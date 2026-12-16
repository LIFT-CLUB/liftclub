create type public.vehicle_type as enum ('sedan', 'hatchback', 'suv', 'minibus', 'other');

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references auth.users(id) on delete cascade,
  make text not null,
  model text not null,
  year integer not null,
  colour text not null,
  registration_number text not null,
  vehicle_type public.vehicle_type not null default 'sedan',
  seat_count integer not null default 4,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_year check (year >= 1990 and year <= extract(year from now()) + 1),
  constraint valid_seats check (seat_count >= 2 and seat_count <= 8),
  constraint registration_format check (registration_number ~ '^[A-Z0-9]{4,10}$')
);

create index vehicles_driver_id on public.vehicles (driver_id);

create policy "Drivers manage their own vehicles"
  on public.vehicles for all
  using (auth.uid() = driver_id);

create policy "Anyone can view active vehicles"
  on public.vehicles for select
  using (is_active = true);

create table public.driver_payouts (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references auth.users(id) on delete cascade,
  bank_name text not null,
  account_holder text not null,
  account_number text not null,
  branch_code text not null,
  account_type text not null default 'cheque',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_branch_code check (branch_code ~ '^[0-9]{6}$')
);

create index driver_payouts_driver_id on public.driver_payouts (driver_id);

create policy "Drivers manage their own payout details"
  on public.driver_payouts for all
  using (auth.uid() = driver_id);

create type public.ride_status as enum ('scheduled', 'in_progress', 'completed', 'cancelled');

create table public.rides (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete restrict,
  origin_address text not null,
  origin_lat float,
  origin_lng float,
  destination_address text not null,
  destination_lat float,
  destination_lng float,
  departure_time timestamptz not null,
  available_seats integer not null,
  price_per_seat integer not null,
  notes text,
  status public.ride_status not null default 'scheduled',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_seats_available check (available_seats > 0),
  constraint valid_price check (price_per_seat > 0)
);

create index rides_driver_id on public.rides (driver_id);
create index rides_status on public.rides (status);
create index rides_departure on public.rides (departure_time);

create policy "Drivers manage their own rides"
  on public.rides for all
  using (auth.uid() = driver_id);

create policy "Anyone can view scheduled rides"
  on public.rides for select
  using (status = 'scheduled');

create type public.request_status as enum ('pending', 'accepted', 'rejected', 'cancelled', 'completed');

create table public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  rider_id uuid not null references public.profiles(id) on delete cascade,
  seats_requested integer not null default 1,
  pickup_address text,
  pickup_lat float,
  pickup_lng float,
  notes text,
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_seats_requested check (seats_requested > 0),
  unique (ride_id, rider_id)
);

create index ride_requests_ride_id on public.ride_requests (ride_id);
create index ride_requests_rider_id on public.ride_requests (rider_id);
create index ride_requests_status on public.ride_requests (status);

create policy "Riders view their own requests"
  on public.ride_requests for select
  using (auth.uid() = rider_id);

create policy "Drivers view requests for their rides"
  on public.ride_requests for select
  using (
    exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id
      and rides.driver_id = auth.uid()
    )
  );

create policy "Riders create requests"
  on public.ride_requests for insert
  with check (auth.uid() = rider_id);

create policy "Drivers update requests for their rides"
  on public.ride_requests for update
  using (
    exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id
      and rides.driver_id = auth.uid()
    )
  );

create policy "Riders cancel their pending requests"
  on public.ride_requests for update
  using (auth.uid() = rider_id and status in ('pending', 'accepted'))
  with check (auth.uid() = rider_id and status in ('pending', 'accepted', 'cancelled'));

create table public.driver_info (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid unique not null references auth.users(id) on delete cascade,
  bio text,
  experience_years integer default 0,
  languages text[] default array['English'],
  smoking_allowed boolean default false,
  pets_allowed boolean default false,
  music_allowed boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index driver_info_driver_id on public.driver_info (driver_id);

create policy "Drivers manage their own info"
  on public.driver_info for all
  using (auth.uid() = driver_id);

create policy "Anyone can view driver info"
  on public.driver_info for select
  using (true);

create or replace function public.handle_driver_setup()
returns trigger
language plpgsql
security definer
as $$
begin
  if new.role = 'driver' and old.role is distinct from new.role then
    insert into public.driver_info (driver_id)
    values (new.id)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger after_driver_role_set
  after insert or update on public.profiles
  for each row
  execute function public.handle_driver_setup();
