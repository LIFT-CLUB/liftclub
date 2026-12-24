create table if not exists public.booking_calls (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.ride_requests(id) on delete cascade,
  initiated_by uuid not null references auth.users(id) on delete cascade,
  room_name text not null,
  room_url text not null,
  status text not null default 'ringing'
    check (status in ('ringing', 'connected', 'ended', 'missed')),
  created_at timestamptz not null default now(),
  room_expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  check (room_url ~ '^https://[A-Za-z0-9.-]+\.daily\.co/')
);

create index if not exists booking_calls_booking_created_idx
  on public.booking_calls (booking_id, created_at desc);

alter table public.booking_calls enable row level security;
grant select on public.booking_calls to authenticated;

drop policy if exists "Booking participants can view call status"
  on public.booking_calls;
create policy "Booking participants can view call status"
  on public.booking_calls for select
  using (public.is_booking_participant(booking_id));

create or replace function public.create_booking_call(
  target_booking_id uuid,
  daily_room_name text,
  daily_room_url text,
  room_expires_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_booking public.ride_requests%rowtype;
  ride_status text;
  latest_call public.booking_calls%rowtype;
  new_call_id uuid;
begin
  if auth.uid() is null or not public.is_booking_participant(target_booking_id) then
    raise exception 'Only booking participants can start a call.' using errcode = '42501';
  end if;

  select * into target_booking
  from public.ride_requests
  where id = target_booking_id
  for update;

  select r.status::text into ride_status
  from public.rides r
  where r.id = target_booking.ride_id;

  if target_booking.status <> 'accepted'
    or ride_status not in ('scheduled', 'in_progress')
  then
    raise exception 'Calls are available only for accepted active bookings.';
  end if;
  if daily_room_name !~ '^[A-Za-z0-9_-]{6,64}$'
    or daily_room_url !~ '^https://[A-Za-z0-9.-]+\.daily\.co/'
    or room_expires_at <= now()
    or room_expires_at > now() + interval '2 hours'
  then
    raise exception 'The call room configuration is invalid.';
  end if;

  select * into latest_call
  from public.booking_calls
  where booking_id = target_booking_id
  order by created_at desc
  limit 1;

  if found and (
    latest_call.status in ('ringing', 'connected')
    or latest_call.created_at > now() - interval '30 seconds'
  ) then
    raise exception 'A call is already active or was started recently.';
  end if;

  insert into public.booking_calls (
    booking_id, initiated_by, room_name, room_url, room_expires_at
  ) values (
    target_booking_id, auth.uid(), daily_room_name, daily_room_url, room_expires_at
  )
  returning id into new_call_id;

  return new_call_id;
end;
$$;

revoke all on function public.create_booking_call(uuid, text, text, timestamptz) from public, anon;
grant execute on function public.create_booking_call(uuid, text, text, timestamptz) to authenticated;

create or replace function public.join_booking_call(target_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_call public.booking_calls%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join this call.' using errcode = '42501';
  end if;

  select * into target_call
  from public.booking_calls
  where id = target_call_id
  for update;
  if not found or not public.is_booking_participant(target_call.booking_id) then
    return false;
  end if;

  if target_call.status = 'connected'
    and target_call.room_expires_at > now()
  then
    return true;
  end if;

  if target_call.status <> 'ringing'
    or target_call.initiated_by = auth.uid()
    or target_call.room_expires_at <= now()
  then
    return false;
  end if;

  update public.booking_calls
  set status = 'connected', updated_at = now()
  where id = target_call.id;
  return true;
end;
$$;

revoke all on function public.join_booking_call(uuid) from public, anon;
grant execute on function public.join_booking_call(uuid) to authenticated;

create or replace function public.expire_booking_call(target_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_call public.booking_calls%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update this call.' using errcode = '42501';
  end if;

  select * into target_call
  from public.booking_calls
  where id = target_call_id
  for update;
  if not found or not public.is_booking_participant(target_call.booking_id) then
    return false;
  end if;
  if target_call.status <> 'ringing'
    or target_call.created_at > now() - interval '30 seconds'
  then
    return false;
  end if;

  update public.booking_calls
  set status = 'missed', updated_at = now()
  where id = target_call.id;
  return true;
end;
$$;

revoke all on function public.expire_booking_call(uuid) from public, anon;
grant execute on function public.expire_booking_call(uuid) to authenticated;

create or replace function public.end_booking_call(target_call_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from public.booking_calls c
    where c.id = target_call_id
      and public.is_booking_participant(c.booking_id)
      and c.status in ('ringing', 'connected')
  ) then
    return false;
  end if;

  update public.booking_calls
  set status = 'ended', updated_at = now()
  where id = target_call_id;
  return true;
end;
$$;

revoke all on function public.end_booking_call(uuid) from public, anon;
grant execute on function public.end_booking_call(uuid) to authenticated;

create or replace function public.notify_booking_call()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rider_id uuid;
  driver_id uuid;
  recipient_id uuid;
begin
  select rr.rider_id, r.driver_id
  into rider_id, driver_id
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = new.booking_id;

  if tg_op = 'INSERT' then
    recipient_id := case when new.initiated_by = rider_id then driver_id else rider_id end;
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id
    ) values (
      recipient_id, 'booking_update', 'Incoming LiftClub call',
      'Your ride participant is calling. Open the booking to answer.', new.booking_id
    );
  elsif new.status = 'missed' and old.status is distinct from new.status then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id
    ) values (
      new.initiated_by, 'booking_update', 'Missed LiftClub call',
      'Your ride participant could not answer your call.', new.booking_id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_booking_call_started on public.booking_calls;
create trigger notify_booking_call_started
  after insert on public.booking_calls
  for each row execute function public.notify_booking_call();

drop trigger if exists notify_booking_call_missed on public.booking_calls;
create trigger notify_booking_call_missed
  after update of status on public.booking_calls
  for each row
  when (old.status is distinct from new.status)
  execute function public.notify_booking_call();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'booking_calls'
    )
  then
    alter publication supabase_realtime add table public.booking_calls;
  end if;
end;
$$;
