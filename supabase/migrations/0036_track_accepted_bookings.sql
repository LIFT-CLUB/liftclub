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
      and r.status in ('scheduled', 'in_progress')
      and (
        (
          r.driver_id = auth.uid()
          and exists (
            select 1
            from public.ride_requests rr
            where rr.ride_id = r.id
              and rr.status = 'accepted'
          )
        )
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

revoke all on function public.clear_trip_locations_after_ride_end() from public, anon, authenticated;

create or replace function public.clear_trip_locations_after_ride_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('scheduled', 'in_progress') then
    delete from public.trip_locations where ride_id = new.id;
  end if;
  return new;
end;
$$;

create or replace function public.clear_trip_location_after_booking_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ride_driver_id uuid;
begin
  if old.status = 'accepted' and new.status <> 'accepted' then
    delete from public.trip_locations
    where ride_id = new.ride_id
      and user_id = new.rider_id;

    if not exists (
      select 1
      from public.ride_requests
      where ride_id = new.ride_id
        and status = 'accepted'
    ) then
      select driver_id into ride_driver_id
      from public.rides
      where id = new.ride_id;

      delete from public.trip_locations
      where ride_id = new.ride_id
        and user_id = ride_driver_id;
    end if;
  end if;
  return new;
end;
$$;
