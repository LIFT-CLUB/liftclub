create or replace function public.is_active_ride_participant(target_ride_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rides r
    where r.id = target_ride_id
      and r.status = 'in_progress'
      and (
        r.driver_id = auth.uid()
        or exists (
          select 1
          from public.ride_requests rr
          where rr.ride_id = r.id
            and rr.rider_id = auth.uid()
            and rr.status = 'accepted'
        )
      )
  );
$$;

revoke all on function public.is_active_ride_participant(uuid) from public;
grant execute on function public.is_active_ride_participant(uuid) to authenticated;

create table public.trip_locations (
  ride_id uuid not null references public.rides(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_meters double precision check (accuracy_meters is null or accuracy_meters between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (ride_id, user_id)
);

create index trip_locations_ride_id_idx on public.trip_locations (ride_id);
alter table public.trip_locations enable row level security;
grant select, insert, update, delete on public.trip_locations to authenticated;

create policy "Active ride participants can view shared locations"
  on public.trip_locations for select
  using (public.is_active_ride_participant(ride_id));

create policy "Users can share their own location during an active ride"
  on public.trip_locations for insert
  with check (
    auth.uid() = user_id
    and public.is_active_ride_participant(ride_id)
  );

create policy "Users can update their own shared location"
  on public.trip_locations for update
  using (
    auth.uid() = user_id
    and public.is_active_ride_participant(ride_id)
  )
  with check (
    auth.uid() = user_id
    and public.is_active_ride_participant(ride_id)
  );

create policy "Users can stop sharing their own location"
  on public.trip_locations for delete
  using (auth.uid() = user_id);

create or replace function public.clear_trip_locations_after_ride_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'in_progress' then
    delete from public.trip_locations where ride_id = new.id;
  end if;
  return new;
end;
$$;

create trigger clear_trip_locations_after_ride_end
  after update of status on public.rides
  for each row
  when (old.status is distinct from new.status)
  execute function public.clear_trip_locations_after_ride_end();

create or replace function public.clear_trip_location_after_booking_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'accepted' and new.status <> 'accepted' then
    delete from public.trip_locations
    where ride_id = new.ride_id
      and user_id = new.rider_id;
  end if;
  return new;
end;
$$;

create trigger clear_trip_location_after_booking_end
  after update of status on public.ride_requests
  for each row
  when (old.status is distinct from new.status)
  execute function public.clear_trip_location_after_booking_end();
