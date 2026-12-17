alter table public.rides
  drop constraint if exists valid_seats_available;

alter table public.rides
  add constraint valid_seats_available check (available_seats >= 0);

create or replace function public.request_to_join_ride(
  target_ride_id uuid,
  requested_seats integer,
  requested_pickup_address text default null,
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
    where id = current_user_id and role = 'rider'
  ) then
    raise exception 'Only signed-in riders can request rides.' using errcode = '42501';
  end if;

  if requested_seats is null or requested_seats < 1 or requested_seats > 4 then
    return 'invalid_seats';
  end if;
  if char_length(coalesce(requested_pickup_address, '')) > 250
    or char_length(coalesce(requested_notes, '')) > 500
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
    ride_id, rider_id, seats_requested, pickup_address, notes
  ) values (
    target_ride.id,
    current_user_id,
    requested_seats,
    nullif(trim(requested_pickup_address), ''),
    nullif(trim(requested_notes), '')
  );

  return 'sent';
end;
$$;

revoke all on function public.request_to_join_ride(uuid, integer, text, text) from public, anon;
grant execute on function public.request_to_join_ride(uuid, integer, text, text) to authenticated;

create or replace function public.respond_to_ride_request(
  target_request_id uuid,
  decision text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_request public.ride_requests%rowtype;
  target_ride public.rides%rowtype;
  target_request_ride_id uuid;
begin
  if current_user_id is null or not exists (
    select 1 from public.profiles
    where id = current_user_id and role = 'driver'
  ) then
    raise exception 'Only signed-in drivers can respond to ride requests.' using errcode = '42501';
  end if;

  if decision is null or decision not in ('accept', 'reject') then
    raise exception 'Choose accept or reject.' using errcode = '22023';
  end if;

  select ride_id into target_request_ride_id
  from public.ride_requests
  where id = target_request_id;
  if not found then
    return 'not_found';
  end if;

  select * into target_ride
  from public.rides
  where id = target_request_ride_id
  for update;
  if not found then
    return 'not_found';
  end if;

  select * into target_request
  from public.ride_requests
  where id = target_request_id
  for update;
  if not found then
    return 'not_found';
  end if;
  if target_request.ride_id <> target_ride.id then
    return 'not_found';
  end if;
  if target_request.status <> 'pending' then
    return 'not_pending';
  end if;

  if target_ride.driver_id <> current_user_id then
    return 'not_your_ride';
  end if;
  if target_ride.status <> 'scheduled' or target_ride.departure_time <= now() then
    return 'ride_closed';
  end if;
  if decision = 'accept' and target_ride.available_seats < target_request.seats_requested then
    return 'not_enough_seats';
  end if;

  update public.ride_requests
  set status = case when decision = 'accept' then 'accepted'::public.request_status else 'rejected'::public.request_status end,
      updated_at = now()
  where id = target_request.id;

  if decision = 'accept' then
    update public.rides
    set available_seats = available_seats - target_request.seats_requested,
        updated_at = now()
    where id = target_ride.id;
  end if;

  if decision = 'accept' then
    return 'accepted';
  end if;
  return 'rejected';
end;
$$;

revoke all on function public.respond_to_ride_request(uuid, text) from public, anon;
grant execute on function public.respond_to_ride_request(uuid, text) to authenticated;

create or replace function public.cancel_ride_request(target_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_request public.ride_requests%rowtype;
  target_ride public.rides%rowtype;
  target_request_ride_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to cancel this request.' using errcode = '42501';
  end if;

  select ride_id into target_request_ride_id
  from public.ride_requests
  where id = target_request_id and rider_id = auth.uid();
  if not found then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  select * into target_ride
  from public.rides
  where id = target_request_ride_id
  for update;
  if not found then
    raise exception 'Ride not found.' using errcode = 'P0002';
  end if;

  select * into target_request
  from public.ride_requests
  where id = target_request_id and rider_id = auth.uid()
  for update;
  if not found then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if target_request.ride_id <> target_ride.id then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if target_request.status = 'cancelled' then
    raise exception 'This booking is already cancelled.' using errcode = '22023';
  end if;
  if target_request.status = 'completed' then
    raise exception 'Cannot cancel a completed ride.' using errcode = '22023';
  end if;
  if target_ride.status = 'cancelled' then
    raise exception 'This ride has been cancelled by the driver.' using errcode = '22023';
  end if;
  if target_ride.departure_time < now() then
    raise exception 'Cannot cancel a ride that has already departed.' using errcode = '22023';
  end if;

  update public.ride_requests
  set status = 'cancelled', updated_at = now()
  where id = target_request.id;
  if target_request.status = 'accepted' then
    update public.rides r
    set available_seats = least(
      coalesce(
        (to_jsonb(r) ->> 'seats_offered')::integer,
        r.available_seats + target_request.seats_requested
      ),
      r.available_seats + target_request.seats_requested
    ),
    updated_at = now()
    where r.id = target_ride.id;
  end if;
  return true;
end;
$$;

revoke all on function public.cancel_ride_request(uuid) from public, anon;
grant execute on function public.cancel_ride_request(uuid) to authenticated;

revoke insert, update on public.ride_requests from authenticated;
grant update (notes, updated_at) on public.ride_requests to authenticated;
