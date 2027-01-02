create table public.recurring_booking_series (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.profiles(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'cancelled')),
  start_date date not null,
  end_date date not null,
  period_weeks smallint not null check (period_weeks in (1, 2)),
  selected_weekdays smallint[] not null,
  trip_direction text not null check (trip_direction in ('one_way', 'return')),
  seats_requested integer not null check (seats_requested between 1 and 4),
  pickup_address text not null,
  dropoff_address text not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_booking_series_dates_check
    check (end_date = start_date + (period_weeks * 7) - 1),
  constraint recurring_booking_series_weekdays_check
    check (
      cardinality(selected_weekdays) between 1 and 7
      and selected_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]
    )
);

alter table public.ride_requests
  add column recurring_series_id uuid
    references public.recurring_booking_series(id) on delete set null;

create unique index ride_requests_recurring_series_ride_unique
  on public.ride_requests (recurring_series_id, ride_id)
  where recurring_series_id is not null;

create index recurring_booking_series_driver_pending_idx
  on public.recurring_booking_series (driver_id, created_at desc)
  where status = 'pending';

alter table public.recurring_booking_series enable row level security;

create policy "Participants can view recurring booking series"
  on public.recurring_booking_series for select
  using (auth.uid() = rider_id or auth.uid() = driver_id);

grant select on public.recurring_booking_series to authenticated;

create or replace function public.update_recurring_series_after_request_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.recurring_series_id is not null
    and old.status is distinct from new.status
  then
    update public.recurring_booking_series series
    set status = case
      when exists (
        select 1
        from public.ride_requests requests
        where requests.recurring_series_id = new.recurring_series_id
          and requests.status = 'pending'
      ) then series.status
      when exists (
        select 1
        from public.ride_requests requests
        where requests.recurring_series_id = new.recurring_series_id
          and requests.status = 'accepted'
      ) then 'accepted'
      when exists (
        select 1
        from public.ride_requests requests
        where requests.recurring_series_id = new.recurring_series_id
          and requests.status = 'rejected'
      ) then 'rejected'
      else 'cancelled'
    end,
    updated_at = now()
    where series.id = new.recurring_series_id
      and series.status = 'pending';
  end if;
  return new;
end;
$$;

create trigger update_recurring_series_after_request_change
  after update of status on public.ride_requests
  for each row
  execute function public.update_recurring_series_after_request_change();

create or replace function public.create_recurring_booking(
  target_seed_ride_id uuid,
  target_ride_ids uuid[],
  requested_period_weeks smallint,
  requested_weekdays smallint[],
  requested_trip_direction text,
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
  seed_ride public.rides%rowtype;
  target_ride public.rides%rowtype;
  new_series_id uuid;
  ride_count integer;
  start_date date;
  end_date date;
begin
  if current_user_id is null or not exists (
    select 1 from public.profiles
    where id = current_user_id and role = 'rider'
  ) then
    raise exception 'Only signed-in riders can request recurring rides.' using errcode = '42501';
  end if;

  if requested_period_weeks is null
    or requested_period_weeks not in (1, 2)
    or requested_trip_direction is null
    or requested_trip_direction not in ('one_way', 'return')
    or requested_seats is null
    or requested_seats not between 1 and 4
    or requested_weekdays is null
    or cardinality(requested_weekdays) not between 1 and 7
    or not (requested_weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[])
    or target_ride_ids is null
    or cardinality(target_ride_ids) is null
    or cardinality(target_ride_ids) not between 1 and 28
    or char_length(trim(coalesce(requested_pickup_address, ''))) not between 1 and 250
    or char_length(trim(coalesce(requested_dropoff_address, ''))) not between 1 and 250
    or char_length(coalesce(requested_notes, '')) > 500
    or requested_pickup_lat is null or requested_pickup_lat not between -90 and 90
    or requested_pickup_lng is null or requested_pickup_lng not between -180 and 180
    or requested_dropoff_lat is null or requested_dropoff_lat not between -90 and 90
    or requested_dropoff_lng is null or requested_dropoff_lng not between -180 and 180
  then
    return 'invalid_details';
  end if;

  select * into seed_ride
  from public.rides
  where id = target_seed_ride_id;
  if not found or seed_ride.driver_id = current_user_id then
    return 'not_found';
  end if;
  if seed_ride.status <> 'scheduled' or seed_ride.departure_time <= now() then
    return 'not_available';
  end if;

  start_date := (seed_ride.departure_time at time zone 'Africa/Johannesburg')::date;
  end_date := start_date + (requested_period_weeks * 7) - 1;

  select count(*) into ride_count
  from (
    select distinct requested_ride_id
    from unnest(target_ride_ids) as requested(requested_ride_id)
  ) unique_rides;
  if ride_count <> cardinality(target_ride_ids) then
    return 'invalid_details';
  end if;

  select count(*) into ride_count
  from public.rides
  where id = any(target_ride_ids);
  if ride_count <> cardinality(target_ride_ids) then
    return 'not_found';
  end if;

  for target_ride in
    select rides.*
    from public.rides rides
    where rides.id = any(target_ride_ids)
    order by rides.id
    for update
  loop
    if target_ride.driver_id <> seed_ride.driver_id
      or target_ride.status <> 'scheduled'
      or target_ride.departure_time <= now()
      or target_ride.available_seats < requested_seats
    then
      return 'not_available';
    end if;

    if (target_ride.departure_time at time zone 'Africa/Johannesburg')::date
      not between start_date and end_date
      or extract(isodow from target_ride.departure_time at time zone 'Africa/Johannesburg')::smallint
        <> all(requested_weekdays)
    then
      return 'invalid_details';
    end if;

    if lower(trim(target_ride.origin_address)) <> lower(trim(seed_ride.origin_address))
      or lower(trim(target_ride.destination_address)) <> lower(trim(seed_ride.destination_address))
    then
      if requested_trip_direction <> 'return'
        or lower(trim(target_ride.origin_address)) <> lower(trim(seed_ride.destination_address))
        or lower(trim(target_ride.destination_address)) <> lower(trim(seed_ride.origin_address))
      then
        return 'invalid_details';
      end if;
    end if;
  end loop;

  if requested_trip_direction = 'one_way' and exists (
    select 1
    from public.rides rides
    where rides.id = any(target_ride_ids)
    group by (rides.departure_time at time zone 'Africa/Johannesburg')::date
    having count(*) <> 1
  ) then
    return 'invalid_details';
  end if;

  if requested_trip_direction = 'return' and exists (
    select 1
    from public.rides rides
    where rides.id = any(target_ride_ids)
    group by (rides.departure_time at time zone 'Africa/Johannesburg')::date
    having count(*) <> 2
      or count(*) filter (
        where lower(trim(rides.origin_address)) = lower(trim(seed_ride.origin_address))
          and lower(trim(rides.destination_address)) = lower(trim(seed_ride.destination_address))
      ) <> 1
      or count(*) filter (
        where lower(trim(rides.origin_address)) = lower(trim(seed_ride.destination_address))
          and lower(trim(rides.destination_address)) = lower(trim(seed_ride.origin_address))
      ) <> 1
  ) then
    return 'invalid_details';
  end if;

  if requested_trip_direction = 'return' and exists (
    select 1
    from public.rides outbound
    join public.rides return_ride
      on (return_ride.departure_time at time zone 'Africa/Johannesburg')::date
        = (outbound.departure_time at time zone 'Africa/Johannesburg')::date
      and lower(trim(return_ride.origin_address)) = lower(trim(seed_ride.destination_address))
      and lower(trim(return_ride.destination_address)) = lower(trim(seed_ride.origin_address))
    where outbound.id = any(target_ride_ids)
      and return_ride.id = any(target_ride_ids)
      and lower(trim(outbound.origin_address)) = lower(trim(seed_ride.origin_address))
      and lower(trim(outbound.destination_address)) = lower(trim(seed_ride.destination_address))
      and return_ride.departure_time <= outbound.departure_time
  ) then
    return 'invalid_details';
  end if;

  if exists (
    select 1
    from public.ride_requests requests
    where requests.rider_id = current_user_id
      and requests.ride_id = any(target_ride_ids)
  ) then
    return 'already_requested';
  end if;

  insert into public.recurring_booking_series (
    rider_id, driver_id, start_date, end_date, period_weeks,
    selected_weekdays, trip_direction, seats_requested,
    pickup_address, dropoff_address, notes
  ) values (
    current_user_id, seed_ride.driver_id, start_date, end_date, requested_period_weeks,
    requested_weekdays, requested_trip_direction, requested_seats,
    trim(requested_pickup_address), trim(requested_dropoff_address),
    nullif(trim(requested_notes), '')
  )
  returning id into new_series_id;

  for target_ride in
    select rides.*
    from public.rides rides
    where rides.id = any(target_ride_ids)
    order by rides.departure_time, rides.id
  loop
    if lower(trim(target_ride.origin_address)) = lower(trim(seed_ride.origin_address))
      and lower(trim(target_ride.destination_address)) = lower(trim(seed_ride.destination_address))
    then
      insert into public.ride_requests (
        ride_id, rider_id, seats_requested, pickup_address, pickup_lat, pickup_lng,
        dropoff_address, dropoff_lat, dropoff_lng, notes, recurring_series_id
      ) values (
        target_ride.id, current_user_id, requested_seats,
        trim(requested_pickup_address), requested_pickup_lat, requested_pickup_lng,
        trim(requested_dropoff_address), requested_dropoff_lat, requested_dropoff_lng,
        nullif(trim(requested_notes), ''), new_series_id
      );
    else
      insert into public.ride_requests (
        ride_id, rider_id, seats_requested, pickup_address, pickup_lat, pickup_lng,
        dropoff_address, dropoff_lat, dropoff_lng, notes, recurring_series_id
      ) values (
        target_ride.id, current_user_id, requested_seats,
        trim(requested_dropoff_address), requested_dropoff_lat, requested_dropoff_lng,
        trim(requested_pickup_address), requested_pickup_lat, requested_pickup_lng,
        nullif(trim(requested_notes), ''), new_series_id
      );
    end if;
  end loop;

  return 'sent';
end;
$$;

revoke all on function public.create_recurring_booking(
  uuid, uuid[], smallint, smallint[], text, integer, text, text,
  double precision, double precision, double precision, double precision, text
) from public, anon;
grant execute on function public.create_recurring_booking(
  uuid, uuid[], smallint, smallint[], text, integer, text, text,
  double precision, double precision, double precision, double precision, text
) to authenticated;

create or replace function public.respond_to_recurring_booking(
  target_series_id uuid,
  decision text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_series public.recurring_booking_series%rowtype;
  target_ride public.rides%rowtype;
begin
  if current_user_id is null or not exists (
    select 1 from public.profiles
    where id = current_user_id and role = 'driver'
  ) then
    raise exception 'Only signed-in drivers can respond to recurring requests.' using errcode = '42501';
  end if;
  if decision not in ('accept', 'reject') then
    raise exception 'Choose accept or reject.' using errcode = '22023';
  end if;

  select * into target_series
  from public.recurring_booking_series
  where id = target_series_id
  for update;
  if not found then
    return 'not_found';
  end if;
  if target_series.driver_id <> current_user_id then
    return 'not_your_series';
  end if;
  if target_series.status <> 'pending' then
    return 'not_pending';
  end if;
  if not exists (
    select 1 from public.ride_requests
    where recurring_series_id = target_series.id and status = 'pending'
  ) then
    return 'not_pending';
  end if;

  if decision = 'reject' then
    update public.recurring_booking_series
    set status = 'rejected', updated_at = now()
    where id = target_series.id;
    update public.ride_requests
    set status = 'rejected', updated_at = now()
    where recurring_series_id = target_series.id and status = 'pending';
    return 'rejected';
  end if;

  for target_ride in
    select rides.*
    from public.rides rides
    where rides.id in (
      select requests.ride_id
      from public.ride_requests requests
      where requests.recurring_series_id = target_series.id
        and requests.status = 'pending'
    )
    order by rides.id
    for update
  loop
    if target_ride.status <> 'scheduled' or target_ride.departure_time <= now() then
      return 'ride_closed';
    end if;
  end loop;

  if exists (
    select 1
    from public.rides rides
    join (
      select ride_id, sum(seats_requested) as seats_requested
      from public.ride_requests
      where recurring_series_id = target_series.id and status = 'pending'
      group by ride_id
    ) requests on requests.ride_id = rides.id
    where rides.available_seats < requests.seats_requested
  ) then
    return 'not_enough_seats';
  end if;

  update public.recurring_booking_series
  set status = 'accepted', updated_at = now()
  where id = target_series.id;

  update public.rides rides
  set available_seats = rides.available_seats - requests.seats_requested,
      updated_at = now()
  from (
    select ride_id, sum(seats_requested)::integer as seats_requested
    from public.ride_requests
    where recurring_series_id = target_series.id and status = 'pending'
    group by ride_id
  ) requests
  where rides.id = requests.ride_id;

  update public.ride_requests
  set status = 'accepted', updated_at = now()
  where recurring_series_id = target_series.id and status = 'pending';

  return 'accepted';
end;
$$;

revoke all on function public.respond_to_recurring_booking(uuid, text) from public, anon;
grant execute on function public.respond_to_recurring_booking(uuid, text) to authenticated;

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
  if decision not in ('accept', 'reject') then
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
  if target_request.recurring_series_id is not null then
    return 'series_required';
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
  set status = case
        when decision = 'accept' then 'accepted'::public.request_status
        else 'rejected'::public.request_status
      end,
      updated_at = now()
  where id = target_request.id;

  if decision = 'accept' then
    update public.rides
    set available_seats = available_seats - target_request.seats_requested,
        updated_at = now()
    where id = target_ride.id;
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
  target_series_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to cancel this request.' using errcode = '42501';
  end if;

  select ride_id, recurring_series_id
  into target_request_ride_id, target_series_id
  from public.ride_requests
  where id = target_request_id and rider_id = auth.uid();
  if not found then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if target_series_id is not null then
    perform 1
    from public.recurring_booking_series
    where id = target_series_id
    for update;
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
  if not found or target_request.ride_id <> target_ride.id then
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
    update public.rides rides
    set available_seats = least(
      coalesce(
        (to_jsonb(rides) ->> 'seats_offered')::integer,
        rides.available_seats + target_request.seats_requested
      ),
      rides.available_seats + target_request.seats_requested
    ),
        updated_at = now()
    where rides.id = target_ride.id;
  end if;
  return true;
end;
$$;

revoke all on function public.cancel_ride_request(uuid) from public, anon;
grant execute on function public.cancel_ride_request(uuid) to authenticated;

revoke all on function public.create_recurring_booking(
  uuid, uuid[], smallint, smallint[], text, integer, text, text,
  double precision, double precision, double precision, double precision, text
) from public, anon;
grant execute on function public.create_recurring_booking(
  uuid, uuid[], smallint, smallint[], text, integer, text, text,
  double precision, double precision, double precision, double precision, text
) to authenticated;

revoke all on function public.respond_to_recurring_booking(uuid, text) from public, anon;
grant execute on function public.respond_to_recurring_booking(uuid, text) to authenticated;

revoke all on function public.update_recurring_series_after_request_change()
  from public, anon, authenticated;
