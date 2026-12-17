create or replace function public.become_driver()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_role public.user_role;
begin
  if auth.uid() is null then
    raise exception 'Sign in to start driver onboarding.' using errcode = '42501';
  end if;

  select role into current_role
  from public.profiles
  where id = auth.uid()
  for update;

  if not found then
    raise exception 'Account profile not found.' using errcode = 'P0002';
  end if;

  if current_role = 'driver' then
    return;
  end if;

  if current_role <> 'rider' then
    raise exception 'Only rider accounts can start driver onboarding.' using errcode = '42501';
  end if;

  perform set_config('app.allow_signup_role_assignment', 'on', true);
  update public.profiles
  set role = 'driver',
      driver_status = 'not_submitted'
  where id = auth.uid()
    and role = 'rider';

  if not found then
    raise exception 'Could not start driver onboarding.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.become_driver() from public, anon;
grant execute on function public.become_driver() to authenticated;

create or replace function public.request_to_join_ride(
  target_ride_id uuid,
  requested_seats integer,
  requested_pickup_address text,
  requested_dropoff_address text,
  requested_pickup_lat double precision,
  requested_pickup_lng double precision,
  requested_dropoff_lat double precision,
  requested_dropoff_lng double precision,
  requested_notes text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_ride public.rides%rowtype;
begin
  if current_user_id is null or not exists (
    select 1 from public.profiles
    where id = current_user_id and role in ('rider', 'driver')
  ) then
    raise exception 'Only signed-in riders and drivers can request rides.' using errcode = '42501';
  end if;

  if requested_seats is null or requested_seats < 1 or requested_seats > 4 then
    return 'invalid_seats';
  end if;
  if requested_pickup_address is null
    or char_length(trim(requested_pickup_address)) not between 1 and 250
    or requested_dropoff_address is null
    or char_length(trim(requested_dropoff_address)) not between 1 and 250
    or char_length(coalesce(requested_notes, '')) > 500
    or requested_pickup_lat is null
    or requested_pickup_lng is null
    or requested_dropoff_lat is null
    or requested_dropoff_lng is null
    or requested_pickup_lat not between -90 and 90
    or requested_pickup_lng not between -180 and 180
    or requested_dropoff_lat not between -90 and 90
    or requested_dropoff_lng not between -180 and 180
  then
    return 'invalid_details';
  end if;

  select * into target_ride
  from public.rides
  where id = target_ride_id
  for update;
  if not found then
    return 'not_found';
  end if;
  if target_ride.driver_id = current_user_id then
    return 'own_ride';
  end if;
  if target_ride.status <> 'scheduled' or target_ride.departure_time <= now() then
    return 'not_available';
  end if;
  if target_ride.available_seats < requested_seats then
    return 'not_enough_seats';
  end if;

  insert into public.ride_requests (
    ride_id,
    rider_id,
    seats_requested,
    pickup_address,
    pickup_lat,
    pickup_lng,
    dropoff_address,
    dropoff_lat,
    dropoff_lng,
    notes
  ) values (
    target_ride.id,
    current_user_id,
    requested_seats,
    trim(requested_pickup_address),
    requested_pickup_lat,
    requested_pickup_lng,
    trim(requested_dropoff_address),
    requested_dropoff_lat,
    requested_dropoff_lng,
    nullif(trim(requested_notes), '')
  );

  return 'sent';
end;
$$;

revoke all on function public.request_to_join_ride(
  uuid, integer, text, text, double precision, double precision,
  double precision, double precision, text
) from public, anon;
grant execute on function public.request_to_join_ride(
  uuid, integer, text, text, double precision, double precision,
  double precision, double precision, text
) to authenticated;
