create table if not exists public.pickup_verifications (
  booking_id uuid primary key references public.ride_requests(id) on delete cascade,
  rider_id uuid not null references auth.users(id) on delete cascade,
  pickup_code text not null check (pickup_code ~ '^[0-9]{6}$'),
  failed_attempts integer not null default 0 check (failed_attempts between 0 and 5),
  locked_until timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.pickup_verifications enable row level security;
grant select on public.pickup_verifications to authenticated;

drop policy if exists "Riders can view their own pickup verification code"
  on public.pickup_verifications;
create policy "Riders can view their own pickup verification code"
  on public.pickup_verifications for select
  using (rider_id = auth.uid());

create or replace function public.create_booking_pickup_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if new.status = 'accepted'
    and (tg_op = 'INSERT' or old.status is distinct from new.status)
  then
    code := lpad(
      ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint % 1000000)::text),
      6,
      '0'
    );
    insert into public.pickup_verifications (booking_id, rider_id, pickup_code)
    values (new.id, new.rider_id, code)
    on conflict (booking_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists create_booking_pickup_code_after_accept on public.ride_requests;
create trigger create_booking_pickup_code_after_accept
  after insert or update of status on public.ride_requests
  for each row execute function public.create_booking_pickup_code();

insert into public.pickup_verifications (booking_id, rider_id, pickup_code)
select
  rr.id,
  rr.rider_id,
  lpad(
    ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))::bit(48)::bigint % 1000000)::text),
    6,
    '0'
  )
from public.ride_requests rr
where rr.status = 'accepted'
on conflict (booking_id) do nothing;

create or replace function public.verify_booking_pickup_pin(
  target_booking_id uuid,
  provided_pin text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  verification public.pickup_verifications%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to verify a pickup PIN.' using errcode = '42501';
  end if;

  if provided_pin !~ '^[0-9]{6}$' then
    return 'invalid';
  end if;

  select v.* into verification
  from public.pickup_verifications v
  join public.ride_requests rr on rr.id = v.booking_id
  join public.rides r on r.id = rr.ride_id
  where v.booking_id = target_booking_id
    and rr.status = 'accepted'
    and r.status in ('scheduled', 'in_progress')
    and r.driver_id = auth.uid()
  for update of v;

  if not found then
    return 'not_found';
  end if;
  if verification.locked_until is not null and verification.locked_until > now() then
    return 'locked';
  end if;
  if verification.pickup_code <> provided_pin then
    update public.pickup_verifications
    set failed_attempts = failed_attempts + 1,
        locked_until = case
          when failed_attempts + 1 >= 5 then now() + interval '15 minutes'
          else null
        end
    where booking_id = target_booking_id;
    return 'invalid';
  end if;

  update public.pickup_verifications
  set verified_at = coalesce(verified_at, now()),
      failed_attempts = 0,
      locked_until = null
  where booking_id = target_booking_id;
  return 'verified';
end;
$$;

revoke all on function public.verify_booking_pickup_pin(uuid, text) from public, anon;
grant execute on function public.verify_booking_pickup_pin(uuid, text) to authenticated;

create or replace function public.require_verified_pickups_before_ride_start()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'in_progress' and old.status is distinct from new.status
    and exists (
      select 1
      from public.ride_requests rr
      left join public.pickup_verifications pv on pv.booking_id = rr.id
      where rr.ride_id = new.id
        and rr.status = 'accepted'
        and pv.verified_at is null
    )
  then
    raise exception 'Verify all accepted riders pickup PINs before starting the trip.';
  end if;
  return new;
end;
$$;

drop trigger if exists require_verified_pickups_before_ride_start on public.rides;
create trigger require_verified_pickups_before_ride_start
  before update of status on public.rides
  for each row
  when (old.status is distinct from new.status)
  execute function public.require_verified_pickups_before_ride_start();
