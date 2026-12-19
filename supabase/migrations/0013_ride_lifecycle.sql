create or replace function public.complete_driver_ride(target_ride_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_ride public.rides%rowtype;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'driver'
  ) then
    raise exception 'Only drivers can complete rides.'
      using errcode = '42501';
  end if;

  select *
    into target_ride
  from public.rides
  where id = target_ride_id
    and driver_id = auth.uid()
  for update;

  if not found then
    return false;
  end if;

  if target_ride.status <> 'in_progress'
    and not (target_ride.status = 'scheduled' and target_ride.departure_time <= now())
  then
    return false;
  end if;

  update public.rides
  set status = 'completed',
      updated_at = now()
  where id = target_ride.id;

  update public.ride_requests
  set status = 'completed',
      updated_at = now()
  where ride_id = target_ride.id
    and status = 'accepted';

  return true;
end;
$$;

revoke all on function public.complete_driver_ride(uuid) from public;
grant execute on function public.complete_driver_ride(uuid) to authenticated;
