do $$
begin
  create type public.driver_status as enum (
    'not_submitted', 'pending', 'approved', 'rejected', 'suspended'
  );
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  create type public.vehicle_type as enum (
    'sedan', 'hatchback', 'suv', 'minibus', 'other'
  );
exception
  when duplicate_object then null;
end;
$$;

do $$
begin
  create type public.request_status as enum (
    'pending', 'accepted', 'rejected', 'cancelled', 'completed'
  );
exception
  when duplicate_object then null;
end;
$$;

create table if not exists public.vehicles (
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

create index if not exists vehicles_driver_id_idx on public.vehicles (driver_id);

alter table public.profiles
  alter column driver_status drop default;

alter table public.profiles
  alter column driver_status type public.driver_status
  using driver_status::text::public.driver_status;

alter table public.profiles
  alter column driver_status set default 'not_submitted'::public.driver_status;

alter table public.profiles
  add column if not exists rating_summary jsonb
  not null default '{"average": 0, "count": 0}'::jsonb;

update public.profiles p
set rating_summary = jsonb_build_object(
  'average',
  case
    when coalesce((to_jsonb(p) ->> 'rating_count')::integer, 0) > 0
      then round(
        (to_jsonb(p) ->> 'rating_sum')::numeric
        / (to_jsonb(p) ->> 'rating_count')::integer,
        1
      )
    else 0
  end,
  'count',
  coalesce((to_jsonb(p) ->> 'rating_count')::integer, 0)
)
where rating_summary = '{"average": 0, "count": 0}'::jsonb
  and (
    coalesce((to_jsonb(p) ->> 'rating_sum')::integer, 0) <> 0
    or coalesce((to_jsonb(p) ->> 'rating_count')::integer, 0) <> 0
  );

alter table public.vehicles
  add column if not exists year integer,
  add column if not exists registration_number text,
  add column if not exists vehicle_type public.vehicle_type default 'sedan',
  add column if not exists seat_count integer,
  add column if not exists is_active boolean,
  add column if not exists vehicle_photo_path text,
  add column if not exists updated_at timestamptz not null default now();

update public.vehicles v
set registration_number = coalesce(registration_number, to_jsonb(v) ->> 'plate'),
    seat_count = coalesce(seat_count, (to_jsonb(v) ->> 'seats')::integer),
    vehicle_photo_path = coalesce(vehicle_photo_path, to_jsonb(v) ->> 'photo_path'),
    is_active = coalesce(
      is_active,
      (to_jsonb(v) ->> 'status') in ('active', 'approved'),
      true
    );

alter table public.vehicles
  alter column registration_number set not null,
  alter column seat_count set not null,
  alter column vehicle_type set not null,
  alter column is_active set default true,
  alter column is_active set not null;

create or replace function public.sync_vehicle_schema()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  old_data jsonb;
begin
  if tg_op = 'UPDATE' then
    old_data := to_jsonb(old);
    if row_data ? 'registration_number' and row_data ? 'plate' then
      if row_data -> 'registration_number' is distinct from old_data -> 'registration_number' then
        row_data := jsonb_set(row_data, '{plate}', row_data -> 'registration_number');
      else
        row_data := jsonb_set(row_data, '{registration_number}', row_data -> 'plate');
      end if;
    end if;
    if row_data ? 'seat_count' and row_data ? 'seats' then
      if row_data -> 'seat_count' is distinct from old_data -> 'seat_count' then
        row_data := jsonb_set(row_data, '{seats}', row_data -> 'seat_count');
      else
        row_data := jsonb_set(row_data, '{seat_count}', row_data -> 'seats');
      end if;
    end if;
    if row_data ? 'vehicle_photo_path' and row_data ? 'photo_path' then
      if row_data -> 'vehicle_photo_path' is distinct from old_data -> 'vehicle_photo_path' then
        row_data := jsonb_set(row_data, '{photo_path}', row_data -> 'vehicle_photo_path');
      else
        row_data := jsonb_set(row_data, '{vehicle_photo_path}', row_data -> 'photo_path');
      end if;
    end if;
    new.updated_at := now();
  else
    if row_data ? 'registration_number' and row_data ? 'plate' then
      row_data := jsonb_set(
        row_data,
        '{registration_number}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'registration_number', ''),
          nullif(row_data ->> 'plate', '')
        ))
      );
      row_data := jsonb_set(
        row_data,
        '{plate}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'plate', ''),
          nullif(row_data ->> 'registration_number', '')
        ))
      );
    end if;
    if row_data ? 'seat_count' and row_data ? 'seats' then
      row_data := jsonb_set(
        row_data,
        '{seat_count}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'seat_count', ''),
          nullif(row_data ->> 'seats', '')
        )::integer)
      );
      row_data := jsonb_set(
        row_data,
        '{seats}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'seats', ''),
          nullif(row_data ->> 'seat_count', '')
        )::integer)
      );
    end if;
    if row_data ? 'vehicle_photo_path' and row_data ? 'photo_path' then
      row_data := jsonb_set(
        row_data,
        '{vehicle_photo_path}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'vehicle_photo_path', ''),
          nullif(row_data ->> 'photo_path', '')
        ))
      );
      row_data := jsonb_set(
        row_data,
        '{photo_path}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'photo_path', ''),
          nullif(row_data ->> 'vehicle_photo_path', '')
        ))
      );
    end if;
  end if;
  new := jsonb_populate_record(new, row_data);
  return new;
end;
$$;

drop trigger if exists aa_sync_vehicle_schema on public.vehicles;
create trigger aa_sync_vehicle_schema
  before insert or update on public.vehicles
  for each row execute function public.sync_vehicle_schema();

alter table public.rides
  add column if not exists origin_address text,
  add column if not exists destination_address text,
  add column if not exists departure_time timestamptz,
  add column if not exists available_seats integer,
  add column if not exists price_per_seat integer,
  add column if not exists notes text,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'rides' and column_name = 'origin_label'
  ) then
    execute $migration$
      update public.rides
      set origin_address = coalesce(origin_address, origin_label),
          destination_address = coalesce(destination_address, destination_label),
          departure_time = coalesce(departure_time, departure_at),
          available_seats = coalesce(available_seats, seats_available),
          price_per_seat = coalesce(
            price_per_seat,
            round(price_per_seat_cents / 100.0)::integer
          )
    $migration$;
  end if;
end;
$$;

alter table public.rides
  alter column origin_address set not null,
  alter column destination_address set not null,
  alter column departure_time set not null,
  alter column available_seats set not null,
  alter column price_per_seat set not null;

create or replace function public.sync_ride_schema()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  old_data jsonb;
begin
  if tg_op = 'UPDATE' then
    old_data := to_jsonb(old);
    if row_data ? 'origin_address' and row_data ? 'origin_label' then
      if row_data -> 'origin_address' is distinct from old_data -> 'origin_address' then
        row_data := jsonb_set(row_data, '{origin_label}', row_data -> 'origin_address');
      else
        row_data := jsonb_set(row_data, '{origin_address}', row_data -> 'origin_label');
      end if;
    end if;
    if row_data ? 'destination_address' and row_data ? 'destination_label' then
      if row_data -> 'destination_address' is distinct from old_data -> 'destination_address' then
        row_data := jsonb_set(row_data, '{destination_label}', row_data -> 'destination_address');
      else
        row_data := jsonb_set(row_data, '{destination_address}', row_data -> 'destination_label');
      end if;
    end if;
    if row_data ? 'departure_time' and row_data ? 'departure_at' then
      if row_data -> 'departure_time' is distinct from old_data -> 'departure_time' then
        row_data := jsonb_set(row_data, '{departure_at}', row_data -> 'departure_time');
      else
        row_data := jsonb_set(row_data, '{departure_time}', row_data -> 'departure_at');
      end if;
    end if;
    if row_data ? 'available_seats' and row_data ? 'seats_available' then
      if row_data -> 'available_seats' is distinct from old_data -> 'available_seats' then
        row_data := jsonb_set(row_data, '{seats_available}', row_data -> 'available_seats');
      else
        row_data := jsonb_set(row_data, '{available_seats}', row_data -> 'seats_available');
      end if;
    end if;
    if row_data ? 'price_per_seat' and row_data ? 'price_per_seat_cents' then
      if row_data -> 'price_per_seat' is distinct from old_data -> 'price_per_seat' then
        row_data := jsonb_set(
          row_data,
          '{price_per_seat_cents}',
          to_jsonb((row_data ->> 'price_per_seat')::integer * 100)
        );
      else
        row_data := jsonb_set(
          row_data,
          '{price_per_seat}',
          to_jsonb(round((row_data ->> 'price_per_seat_cents')::numeric / 100)::integer)
        );
      end if;
    end if;
    new.updated_at := now();
  else
    if row_data ? 'origin_address' and row_data ? 'origin_label' then
      row_data := jsonb_set(
        row_data,
        '{origin_address}',
        to_jsonb(coalesce(nullif(row_data ->> 'origin_address', ''), nullif(row_data ->> 'origin_label', '')))
      );
      row_data := jsonb_set(
        row_data,
        '{origin_label}',
        to_jsonb(coalesce(nullif(row_data ->> 'origin_label', ''), nullif(row_data ->> 'origin_address', '')))
      );
    end if;
    if row_data ? 'destination_address' and row_data ? 'destination_label' then
      row_data := jsonb_set(
        row_data,
        '{destination_address}',
        to_jsonb(coalesce(nullif(row_data ->> 'destination_address', ''), nullif(row_data ->> 'destination_label', '')))
      );
      row_data := jsonb_set(
        row_data,
        '{destination_label}',
        to_jsonb(coalesce(nullif(row_data ->> 'destination_label', ''), nullif(row_data ->> 'destination_address', '')))
      );
    end if;
    if row_data ? 'departure_time' and row_data ? 'departure_at' then
      row_data := jsonb_set(
        row_data,
        '{departure_time}',
        to_jsonb(coalesce(nullif(row_data ->> 'departure_time', ''), nullif(row_data ->> 'departure_at', '')))
      );
      row_data := jsonb_set(
        row_data,
        '{departure_at}',
        to_jsonb(coalesce(nullif(row_data ->> 'departure_at', ''), nullif(row_data ->> 'departure_time', '')))
      );
    end if;
    if row_data ? 'available_seats' and row_data ? 'seats_available' then
      row_data := jsonb_set(
        row_data,
        '{available_seats}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'available_seats', ''),
          nullif(row_data ->> 'seats_available', ''),
          nullif(row_data ->> 'seats_offered', '')
        )::integer)
      );
      if row_data ? 'seats_offered' then
        row_data := jsonb_set(
          row_data,
          '{seats_offered}',
          to_jsonb(coalesce(
            nullif(row_data ->> 'seats_offered', ''),
            nullif(row_data ->> 'available_seats', '')
          )::integer)
        );
      end if;
      row_data := jsonb_set(
        row_data,
        '{seats_available}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'seats_available', ''),
          nullif(row_data ->> 'available_seats', '')
        )::integer)
      );
    end if;
    if row_data ? 'price_per_seat' and row_data ? 'price_per_seat_cents' then
      row_data := jsonb_set(
        row_data,
        '{price_per_seat}',
        coalesce(
          nullif(row_data -> 'price_per_seat', 'null'::jsonb),
          to_jsonb(round((row_data ->> 'price_per_seat_cents')::numeric / 100)::integer)
        )
      );
      row_data := jsonb_set(
        row_data,
        '{price_per_seat_cents}',
        coalesce(
          nullif(row_data -> 'price_per_seat_cents', 'null'::jsonb),
          to_jsonb((row_data ->> 'price_per_seat')::integer * 100)
        )
      );
    end if;
  end if;
  new := jsonb_populate_record(new, row_data);
  return new;
end;
$$;

drop trigger if exists aa_sync_ride_schema on public.rides;
create trigger aa_sync_ride_schema
  before insert or update on public.rides
  for each row execute function public.sync_ride_schema();

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    where c.conrelid = 'public.rides'::regclass
      and c.contype = 'f'
      and c.confrelid = 'public.profiles'::regclass
      and c.conkey = array[(
        select a.attnum
        from pg_attribute a
        where a.attrelid = 'public.rides'::regclass
          and a.attname = 'driver_id'
          and not a.attisdropped
      )]::smallint[]
  ) then
    alter table public.rides
      add constraint rides_driver_profile_fkey
      foreign key (driver_id) references public.profiles(id)
      on delete cascade not valid;
  end if;
end;
$$;

create table if not exists public.ride_requests (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  rider_id uuid not null references public.profiles(id) on delete cascade,
  seats_requested integer not null default 1,
  pickup_address text,
  pickup_lat double precision,
  pickup_lng double precision,
  notes text,
  status public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_seats_requested check (seats_requested > 0),
  unique (ride_id, rider_id)
);

create index if not exists ride_requests_ride_id_idx on public.ride_requests (ride_id);
create index if not exists ride_requests_rider_id_idx on public.ride_requests (rider_id);
create index if not exists ride_requests_status_idx on public.ride_requests (status);

create table if not exists public.driver_payouts (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null unique references public.profiles(id) on delete cascade,
  bank_name text not null,
  account_holder text not null,
  account_number text not null,
  branch_code text not null check (branch_code ~ '^[0-9]{6}$'),
  account_type text not null default 'cheque',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists driver_payouts_driver_id_unique
  on public.driver_payouts (driver_id);

create table if not exists public.driver_info (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null unique references public.profiles(id) on delete cascade,
  bio text,
  experience_years integer not null default 0,
  languages text[] not null default array['English'],
  smoking_allowed boolean not null default false,
  pets_allowed boolean not null default false,
  music_allowed boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.refund_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.ride_requests(id) on delete cascade,
  rider_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists refund_requests_rider_id_idx
  on public.refund_requests (rider_id);
create unique index if not exists refund_requests_booking_id_unique
  on public.refund_requests (booking_id);

create table if not exists public.driver_ratings (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  rider_id uuid not null references public.profiles(id) on delete cascade,
  ride_id uuid not null references public.rides(id) on delete cascade,
  booking_id uuid not null unique references public.ride_requests(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  review text check (char_length(review) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists driver_ratings_driver_id_idx on public.driver_ratings (driver_id);
create index if not exists driver_ratings_rider_id_idx on public.driver_ratings (rider_id);
create index if not exists driver_ratings_ride_id_idx on public.driver_ratings (ride_id);

create table if not exists public.rating_responses (
  id uuid primary key default gen_random_uuid(),
  rating_id uuid not null unique references public.driver_ratings(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  response text not null check (char_length(response) <= 300),
  created_at timestamptz not null default now()
);

create table if not exists public.trip_locations (
  ride_id uuid not null references public.rides(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_meters double precision
    check (accuracy_meters is null or accuracy_meters between 0 and 10000),
  updated_at timestamptz not null default now(),
  primary key (ride_id, user_id)
);

create index if not exists trip_locations_ride_id_idx on public.trip_locations (ride_id);

create table if not exists public.booking_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.ride_requests(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists booking_messages_booking_created_idx
  on public.booking_messages (booking_id, created_at);

alter table public.driver_documents
  add column if not exists user_id uuid,
  add column if not exists document_type public.document_type,
  add column if not exists file_path text,
  add column if not exists file_name text,
  add column if not exists file_size integer,
  add column if not exists mime_type text,
  add column if not exists uploaded_at timestamptz not null default now(),
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles(id),
  add column if not exists rejection_reason text;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'driver_documents'
      and column_name = 'driver_id'
  ) then
    execute $migration$
      update public.driver_documents
      set user_id = coalesce(user_id, driver_id)
    $migration$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'driver_documents'
      and column_name = 'doc_type'
  ) then
    execute $migration$
      update public.driver_documents
      set document_type = coalesce(
        document_type,
        case doc_type::text
          when 'id_document' then 'id_document'::public.document_type
          when 'drivers_licence' then 'drivers_licence'::public.document_type
          when 'profile_photo' then 'profile_photo'::public.document_type
          when 'prdp' then 'prdp'::public.document_type
          when 'vehicle_registration' then 'vehicle_registration'::public.document_type
          when 'licence_disc' then 'licence_disc'::public.document_type
          when 'roadworthy_certificate' then 'roadworthy_certificate'::public.document_type
          when 'insurance' then 'insurance'::public.document_type
        end
      )
    $migration$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'driver_documents'
      and column_name = 'storage_path'
  ) then
    execute $migration$
      update public.driver_documents
      set file_path = coalesce(file_path, storage_path),
          file_name = coalesce(file_name, regexp_replace(storage_path, '^.*/', ''))
    $migration$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'driver_documents'
      and column_name = 'created_at'
  ) then
    execute $migration$
      update public.driver_documents
      set uploaded_at = coalesce(uploaded_at, created_at, now())
    $migration$;
  end if;
end;
$$;

alter table public.driver_documents
  alter column user_id set not null,
  alter column document_type set not null,
  alter column file_path set not null;

create unique index if not exists driver_documents_unique
  on public.driver_documents (user_id, document_type);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.driver_documents'::regclass
      and conname = 'driver_documents_user_id_fkey'
  ) then
    alter table public.driver_documents
      add constraint driver_documents_user_id_fkey
      foreign key (user_id) references public.profiles(id) on delete cascade not valid;
  end if;
end;
$$;

create or replace function public.sync_driver_document_schema()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  old_data jsonb;
begin
  if tg_op = 'UPDATE' then
    old_data := to_jsonb(old);
    if row_data ? 'user_id' and row_data ? 'driver_id' then
      if row_data -> 'user_id' is distinct from old_data -> 'user_id' then
        row_data := jsonb_set(row_data, '{driver_id}', row_data -> 'user_id');
      else
        row_data := jsonb_set(row_data, '{user_id}', row_data -> 'driver_id');
      end if;
    end if;
    if row_data ? 'document_type' and row_data ? 'doc_type' then
      if row_data -> 'document_type' is distinct from old_data -> 'document_type' then
        row_data := jsonb_set(row_data, '{doc_type}', row_data -> 'document_type');
      else
        row_data := jsonb_set(row_data, '{document_type}', row_data -> 'doc_type');
      end if;
    end if;
    if row_data ? 'file_path' and row_data ? 'storage_path' then
      if row_data -> 'file_path' is distinct from old_data -> 'file_path' then
        row_data := jsonb_set(row_data, '{storage_path}', row_data -> 'file_path');
      else
        row_data := jsonb_set(row_data, '{file_path}', row_data -> 'storage_path');
      end if;
    end if;
  else
    if row_data ? 'user_id' and row_data ? 'driver_id' then
      row_data := jsonb_set(
        row_data, '{user_id}',
        to_jsonb(coalesce(nullif(row_data ->> 'user_id', ''), nullif(row_data ->> 'driver_id', '')))
      );
      row_data := jsonb_set(
        row_data, '{driver_id}',
        to_jsonb(coalesce(nullif(row_data ->> 'driver_id', ''), nullif(row_data ->> 'user_id', '')))
      );
    end if;
    if row_data ? 'document_type' and row_data ? 'doc_type' then
      row_data := jsonb_set(
        row_data, '{document_type}',
        coalesce(nullif(row_data -> 'document_type', 'null'::jsonb), row_data -> 'doc_type')
      );
      row_data := jsonb_set(
        row_data, '{doc_type}',
        coalesce(nullif(row_data -> 'doc_type', 'null'::jsonb), row_data -> 'document_type')
      );
    end if;
    if row_data ? 'file_path' and row_data ? 'storage_path' then
      row_data := jsonb_set(
        row_data, '{file_path}',
        to_jsonb(coalesce(nullif(row_data ->> 'file_path', ''), nullif(row_data ->> 'storage_path', '')))
      );
      row_data := jsonb_set(
        row_data, '{storage_path}',
        to_jsonb(coalesce(nullif(row_data ->> 'storage_path', ''), nullif(row_data ->> 'file_path', '')))
      );
    end if;
    if row_data ? 'file_name' and row_data ? 'file_path' then
      row_data := jsonb_set(
        row_data, '{file_name}',
        to_jsonb(coalesce(
          nullif(row_data ->> 'file_name', ''),
          regexp_replace(coalesce(row_data ->> 'file_path', row_data ->> 'storage_path'), '^.*/', '')
        ))
      );
    end if;
  end if;
  new := jsonb_populate_record(new, row_data);
  return new;
end;
$$;

drop trigger if exists aa_sync_driver_document_schema on public.driver_documents;
create trigger aa_sync_driver_document_schema
  before insert or update on public.driver_documents
  for each row execute function public.sync_driver_document_schema();

alter table public.driver_documents
  drop constraint if exists driver_documents_valid_file_size,
  drop constraint if exists driver_documents_valid_mime_type;

alter table public.driver_documents
  add constraint driver_documents_valid_file_size
  check (file_size is null or file_size between 1 and 5242880) not valid;

alter table public.driver_documents
  add constraint driver_documents_valid_mime_type
  check (
    mime_type is null
    or mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')
  ) not valid;

alter table public.notifications
  add column if not exists notification_type text,
  add column if not exists body text,
  add column if not exists booking_id uuid,
  add column if not exists ride_id uuid,
  add column if not exists read_at timestamptz;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notifications'
      and column_name = 'kind'
  ) then
    execute $migration$
      update public.notifications
      set notification_type = case
        when kind in ('ride_request', 'booking_update', 'message', 'safety_report') then kind
        else 'booking_update'
      end
      where notification_type is null
    $migration$;
  else
    update public.notifications
    set notification_type = 'booking_update'
    where notification_type is null;
  end if;
end;
$$;

alter table public.notifications
  alter column notification_type set default 'booking_update',
  alter column notification_type set not null;

alter table public.notifications
  drop constraint if exists notifications_notification_type_check;

alter table public.notifications
  add constraint notifications_notification_type_check
  check (notification_type in ('ride_request', 'booking_update', 'message', 'safety_report'))
  not valid;

do $$
begin
  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and conname = 'notifications_booking_id_fkey'
  ) then
    alter table public.notifications
      drop constraint notifications_booking_id_fkey;
  end if;
  alter table public.notifications
    add constraint notifications_booking_id_fkey
    foreign key (booking_id) references public.ride_requests(id) on delete set null not valid;

  if exists (
    select 1 from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and conname = 'notifications_ride_id_fkey'
  ) then
    alter table public.notifications
      drop constraint notifications_ride_id_fkey;
  end if;
  alter table public.notifications
    add constraint notifications_ride_id_fkey
    foreign key (ride_id) references public.rides(id) on delete set null not valid;
end;
$$;

create or replace function public.sync_notification_schema()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  row_data jsonb := to_jsonb(new);
  old_data jsonb;
begin
  if row_data ? 'kind' then
    if tg_op = 'UPDATE' then
      old_data := to_jsonb(old);
      if row_data -> 'notification_type' is distinct from old_data -> 'notification_type' then
        row_data := jsonb_set(row_data, '{kind}', row_data -> 'notification_type');
      elsif row_data -> 'kind' is distinct from old_data -> 'kind' then
        row_data := jsonb_set(row_data, '{notification_type}', row_data -> 'kind');
      end if;
    else
      row_data := jsonb_set(
        row_data,
        '{notification_type}',
        to_jsonb(coalesce(nullif(row_data ->> 'notification_type', ''), nullif(row_data ->> 'kind', ''), 'booking_update'))
      );
      row_data := jsonb_set(
        row_data,
        '{kind}',
        to_jsonb(coalesce(nullif(row_data ->> 'kind', ''), nullif(row_data ->> 'notification_type', ''), 'booking_update'))
      );
    end if;
  else
    row_data := jsonb_set(
      row_data,
      '{notification_type}',
      to_jsonb(coalesce(nullif(row_data ->> 'notification_type', ''), 'booking_update'))
    );
  end if;
  new := jsonb_populate_record(new, row_data);
  return new;
end;
$$;

drop trigger if exists aa_sync_notification_schema on public.notifications;
create trigger aa_sync_notification_schema
  before insert or update on public.notifications
  for each row execute function public.sync_notification_schema();

alter table public.incident_reports
  add column if not exists ride_id uuid,
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.profiles(id);

alter table public.incident_reports
  drop constraint if exists incident_reports_booking_id_fkey,
  drop constraint if exists incident_reports_booking_request_fkey,
  drop constraint if exists incident_reports_ride_id_fkey,
  drop constraint if exists incident_reports_category_check;

alter table public.incident_reports
  add constraint incident_reports_booking_request_fkey
  foreign key (booking_id) references public.ride_requests(id) on delete set null not valid,
  add constraint incident_reports_ride_id_fkey
  foreign key (ride_id) references public.rides(id) on delete set null not valid,
  add constraint incident_reports_category_check
  check (
    category in (
      'sos', 'safety_concern', 'harassment', 'vehicle_issue', 'other',
      'unsafe_driving', 'vehicle_problem', 'no_show'
    )
  ) not valid;

create index if not exists incident_reports_reporter_created_idx
  on public.incident_reports (reporter_id, created_at desc);
create index if not exists incident_reports_status_created_idx
  on public.incident_reports (status, created_at);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role::text = 'admin'
        or coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false)
      )
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() = old.id
    and not public.is_admin()
    and coalesce(current_setting('app.allow_signup_role_assignment', true), 'off') <> 'on'
    and to_jsonb(new) ? 'is_admin'
    and to_jsonb(new) -> 'is_admin' is distinct from to_jsonb(old) -> 'is_admin'
  then
    raise exception 'Administrator access cannot be changed by the account owner.'
      using errcode = '42501';
  end if;
  if auth.uid() = old.id
    and not public.is_admin()
    and coalesce(current_setting('app.allow_signup_role_assignment', true), 'off') <> 'on'
    and (
      new.role is distinct from old.role
      or new.driver_status is distinct from old.driver_status
    )
  then
    raise exception 'Account role and driver status cannot be changed by the account owner.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_profile_privilege_escalation on public.profiles;
create trigger prevent_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

create or replace function public.handle_driver_setup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'driver' and (tg_op = 'INSERT' or old.role is distinct from new.role) then
    insert into public.driver_info (driver_id)
    values (new.id)
    on conflict (driver_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists after_driver_role_set on public.profiles;
create trigger after_driver_role_set
  after insert or update on public.profiles
  for each row execute function public.handle_driver_setup();

insert into public.driver_info (driver_id)
select id from public.profiles where role = 'driver'
on conflict (driver_id) do nothing;

create or replace function public.update_driver_status_on_documents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  doc_count integer;
  current_status public.driver_status;
begin
  select driver_status into current_status
  from public.profiles
  where id = new.user_id;

  if current_status in ('not_submitted', 'rejected') then
    select count(distinct document_type) into doc_count
    from public.driver_documents
    where user_id = new.user_id
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo');

    if doc_count >= 3 then
      perform set_config('app.allow_signup_role_assignment', 'on', true);
      update public.profiles
      set driver_status = 'pending'
      where id = new.user_id and driver_status = current_status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists after_document_upload on public.driver_documents;
create trigger after_document_upload
  after insert on public.driver_documents
  for each row execute function public.update_driver_status_on_documents();

create or replace function public.review_driver_document(
  target_document_id uuid,
  decision text,
  rejection_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  driver_user_id uuid;
  total_documents integer;
  outstanding_documents integer;
  final_status text;
  document_status_type text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can review driver documents.'
      using errcode = '42501';
  end if;

  if decision not in ('approve', 'reject') then
    raise exception 'Invalid document decision.' using errcode = '22023';
  end if;
  if decision = 'reject'
    and (rejection_reason is null or char_length(trim(rejection_reason)) = 0)
  then
    raise exception 'A reason is required when rejecting a document.'
      using errcode = '22023';
  end if;

  select user_id into driver_user_id
  from public.driver_documents
  where id = target_document_id
  for update;
  if driver_user_id is null then
    raise exception 'Driver document not found.' using errcode = 'P0002';
  end if;

  update public.driver_documents
  set reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = case
        when decision = 'reject' then left(trim(rejection_reason), 500)
        else null
      end
  where id = target_document_id;

      select format('%I.%I', type_namespace.nspname, status_type.typname)
      into document_status_type
      from pg_attribute status_column
      join pg_type status_type on status_type.oid = status_column.atttypid
      join pg_namespace type_namespace on type_namespace.oid = status_type.typnamespace
      where status_column.attrelid = 'public.driver_documents'::regclass
        and status_column.attname = 'status'
        and not status_column.attisdropped;
      if document_status_type is not null then
        execute format(
          'update public.driver_documents set status = $1::%s where id = $2',
          document_status_type
        )
        using case when decision = 'approve' then 'approved' else 'rejected' end,
          target_document_id;
      end if;

  if decision = 'reject' then
    update public.profiles
    set driver_status = 'rejected'
    where id = driver_user_id and role = 'driver';
  else
    select count(*) into total_documents
    from public.driver_documents
    where user_id = driver_user_id
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo');
    select count(*) into outstanding_documents
    from public.driver_documents
    where user_id = driver_user_id
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo')
      and (reviewed_at is null or rejection_reason is not null);
    update public.profiles
    set driver_status = case
      when total_documents = 3 and outstanding_documents = 0 then 'approved'::public.driver_status
      else 'pending'::public.driver_status
    end
    where id = driver_user_id and role = 'driver';
  end if;

  select driver_status::text into final_status
  from public.profiles
  where id = driver_user_id;
  return final_status;
end;
$$;

revoke all on function public.review_driver_document(uuid, text, text) from public;
grant execute on function public.review_driver_document(uuid, text, text) to authenticated;

create or replace function public.set_initial_signup_role(requested_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_created_at timestamptz;
  current_role public.user_role;
begin
  if auth.uid() is null or requested_role is null
    or requested_role not in ('rider', 'driver')
  then
    raise exception 'Invalid account role.' using errcode = '22023';
  end if;

  select created_at into account_created_at
  from auth.users
  where id = auth.uid();
  if account_created_at is null or account_created_at < now() - interval '10 minutes' then
    raise exception 'Account role can only be selected during sign-up.'
      using errcode = '42501';
  end if;

  select role into current_role
  from public.profiles
  where id = auth.uid();
  if current_role = requested_role then
    return;
  end if;
  if current_role is distinct from 'rider' then
    raise exception 'Account role cannot be changed.' using errcode = '42501';
  end if;

  perform set_config('app.allow_signup_role_assignment', 'on', true);
  update public.profiles
  set role = requested_role
  where id = auth.uid()
    and role = 'rider'
    and driver_status = 'not_submitted';
  if not found then
    raise exception 'Could not set the account role.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_initial_signup_role(public.user_role) from public;
grant execute on function public.set_initial_signup_role(public.user_role) to authenticated;

create or replace function public.is_booking_participant(target_booking_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ride_requests rr
    join public.rides r on r.id = rr.ride_id
    where rr.id = target_booking_id
      and (rr.rider_id = auth.uid() or r.driver_id = auth.uid())
  );
$$;

revoke all on function public.is_booking_participant(uuid) from public;
grant execute on function public.is_booking_participant(uuid) to authenticated;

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
          select 1 from public.ride_requests rr
          where rr.ride_id = r.id
            and rr.rider_id = auth.uid()
            and rr.status = 'accepted'
        )
      )
  );
$$;

revoke all on function public.is_active_ride_participant(uuid) from public;
grant execute on function public.is_active_ride_participant(uuid) to authenticated;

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

drop trigger if exists clear_trip_locations_after_ride_end on public.rides;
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
    where ride_id = new.ride_id and user_id = new.rider_id;
  end if;
  return new;
end;
$$;

drop trigger if exists clear_trip_location_after_booking_end on public.ride_requests;
create trigger clear_trip_location_after_booking_end
  after update of status on public.ride_requests
  for each row
  when (old.status is distinct from new.status)
  execute function public.clear_trip_location_after_booking_end();

create or replace function public.notify_driver_of_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ride_driver_id uuid;
begin
  select driver_id into ride_driver_id
  from public.rides where id = new.ride_id;
  if ride_driver_id is not null then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      ride_driver_id, 'ride_request', 'New ride request',
      'A customer requested a seat on your ride.', new.id, new.ride_id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_driver_of_new_request on public.ride_requests;
create trigger notify_driver_of_new_request
  after insert on public.ride_requests
  for each row execute function public.notify_driver_of_new_request();

create or replace function public.notify_booking_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ride_driver_id uuid;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  select driver_id into ride_driver_id
  from public.rides where id = new.ride_id;

  insert into public.notifications (
    user_id, notification_type, title, body, booking_id, ride_id
  ) values (
    new.rider_id, 'booking_update', 'Booking updated',
    'Your booking status is now ' || new.status::text || '.', new.id, new.ride_id
  );
  if new.status = 'cancelled' and ride_driver_id is not null then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      ride_driver_id, 'booking_update', 'Booking cancelled',
      'A customer cancelled a booking on your ride.', new.id, new.ride_id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_booking_status_change on public.ride_requests;
create trigger notify_booking_status_change
  after update of status on public.ride_requests
  for each row execute function public.notify_booking_status_change();

create or replace function public.notify_booking_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_rider_id uuid;
  ride_driver_id uuid;
  recipient_id uuid;
  target_ride_id uuid;
begin
  select rr.rider_id, r.driver_id, rr.ride_id
  into booking_rider_id, ride_driver_id, target_ride_id
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = new.booking_id;

  if new.sender_id = booking_rider_id then
    recipient_id := ride_driver_id;
  else
    recipient_id := booking_rider_id;
  end if;
  if recipient_id is not null and recipient_id <> new.sender_id then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      recipient_id, 'message', 'New ride message',
      'You have a new message about your booking.', new.booking_id, target_ride_id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_booking_message_recipient on public.booking_messages;
create trigger notify_booking_message_recipient
  after insert on public.booking_messages
  for each row execute function public.notify_booking_message_recipient();

create or replace function public.can_report_ride_incident(
  target_ride_id uuid,
  target_booking_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_ride_id is null and target_booking_id is null then true
    else exists (
      select 1
      from public.rides r
      where r.id = target_ride_id
        and (
          r.driver_id = auth.uid()
          or exists (
            select 1 from public.ride_requests rr
            where rr.ride_id = r.id and rr.rider_id = auth.uid()
          )
        )
        and (
          target_booking_id is null
          or exists (
            select 1 from public.ride_requests rr
            where rr.id = target_booking_id
              and rr.ride_id = r.id
              and (rr.rider_id = auth.uid() or r.driver_id = auth.uid())
          )
        )
    )
  end;
$$;

revoke all on function public.can_report_ride_incident(uuid, uuid) from public;
grant execute on function public.can_report_ride_incident(uuid, uuid) to authenticated;

create or replace function public.notify_admins_of_safety_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (
    user_id, notification_type, title, body, booking_id, ride_id
  )
  select p.id, 'safety_report', 'Safety report received',
    'A user submitted a safety report for administrator review.',
    new.booking_id, new.ride_id
  from public.profiles p
  where p.role = 'admin';
  return new;
end;
$$;

drop trigger if exists notify_admins_of_safety_report on public.incident_reports;
create trigger notify_admins_of_safety_report
  after insert on public.incident_reports
  for each row execute function public.notify_admins_of_safety_report();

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
    select 1 from public.profiles
    where id = auth.uid() and role = 'driver'
  ) then
    raise exception 'Only drivers can complete rides.' using errcode = '42501';
  end if;

  select * into target_ride
  from public.rides
  where id = target_ride_id and driver_id = auth.uid()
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
  set status = 'completed', updated_at = now()
  where id = target_ride.id;
  update public.ride_requests
  set status = 'completed', updated_at = now()
  where ride_id = target_ride.id and status = 'accepted';
  return true;
end;
$$;

revoke all on function public.complete_driver_ride(uuid) from public;
grant execute on function public.complete_driver_ride(uuid) to authenticated;

create or replace function public.cancel_ride_request(target_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_request public.ride_requests%rowtype;
  target_ride public.rides%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to cancel this request.' using errcode = '42501';
  end if;

  select * into target_request
  from public.ride_requests
  where id = target_request_id and rider_id = auth.uid()
  for update;
  if not found then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;
  if target_request.status = 'cancelled' then
    raise exception 'This booking is already cancelled.' using errcode = '22023';
  end if;
  if target_request.status = 'completed' then
    raise exception 'Cannot cancel a completed ride.' using errcode = '22023';
  end if;

  select * into target_ride
  from public.rides
  where id = target_request.ride_id
  for update;
  if not found then
    raise exception 'Ride not found.' using errcode = 'P0002';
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

revoke all on function public.cancel_ride_request(uuid) from public;
grant execute on function public.cancel_ride_request(uuid) to authenticated;

create or replace function public.protect_ride_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin()
    and (
      new.id is distinct from old.id
      or new.ride_id is distinct from old.ride_id
      or new.rider_id is distinct from old.rider_id
      or new.seats_requested is distinct from old.seats_requested
      or new.pickup_address is distinct from old.pickup_address
      or new.pickup_lat is distinct from old.pickup_lat
      or new.pickup_lng is distinct from old.pickup_lng
      or new.created_at is distinct from old.created_at
      or (
        auth.uid() is distinct from old.rider_id
        and new.notes is distinct from old.notes
      )
    )
  then
    raise exception 'Booking details cannot be changed after submission.'
      using errcode = '42501';
  end if;
  if auth.uid() = old.rider_id
    and not public.is_admin()
    and new.status is distinct from old.status
    and not (old.status in ('pending', 'accepted') and new.status = 'cancelled')
  then
    raise exception 'Riders may only cancel their own active requests.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_ride_request_status on public.ride_requests;
create trigger protect_ride_request_status
  before update on public.ride_requests
  for each row execute function public.protect_ride_request_status();

create or replace function public.increment_available_seats(ride_id uuid, seats integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Use cancel_ride_request to restore seats safely.'
    using errcode = '42501';
end;
$$;

revoke all on function public.increment_available_seats(uuid, integer) from public, anon, authenticated;

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.get_driver_rating(driver_uuid uuid)
returns table (
  average_rating numeric,
  total_reviews bigint,
  rating_distribution jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  avg_rating numeric;
  total bigint;
  dist jsonb;
begin
  select coalesce(avg(rating)::numeric(2,1), 0), count(*)
  into avg_rating, total
  from public.driver_ratings
  where driver_id = driver_uuid;
  select jsonb_object_agg(rating, count)
  into dist
  from (
    select rating, count(*) as count
    from public.driver_ratings
    where driver_id = driver_uuid
    group by rating
  ) values_by_rating;
  return query select avg_rating, total, coalesce(dist, '{}'::jsonb);
end;
$$;

create or replace function public.update_driver_rating_summary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  driver_uuid uuid;
  avg_rating numeric;
  total_count bigint;
begin
  if tg_op = 'DELETE' then
    driver_uuid := old.driver_id;
  else
    driver_uuid := new.driver_id;
  end if;
  select coalesce(avg(rating)::numeric(2,1), 0), count(*)
  into avg_rating, total_count
  from public.driver_ratings
  where driver_id = driver_uuid;
  update public.profiles
  set rating_summary = jsonb_build_object('average', avg_rating, 'count', total_count)
  where id = driver_uuid;
  return coalesce(new, old);
end;
$$;

drop trigger if exists handle_driver_ratings_updated_at on public.driver_ratings;
create trigger handle_driver_ratings_updated_at
  before update on public.driver_ratings
  for each row execute function public.handle_updated_at();

drop trigger if exists trigger_update_driver_rating_summary on public.driver_ratings;
create trigger trigger_update_driver_rating_summary
  after insert or update or delete on public.driver_ratings
  for each row execute function public.update_driver_rating_summary();

alter table public.profiles enable row level security;
alter table public.profiles_private enable row level security;
alter table public.vehicles enable row level security;
alter table public.rides enable row level security;
alter table public.ride_requests enable row level security;
alter table public.driver_documents enable row level security;
alter table public.driver_payouts enable row level security;
alter table public.driver_info enable row level security;
alter table public.refund_requests enable row level security;
alter table public.driver_ratings enable row level security;
alter table public.rating_responses enable row level security;
alter table public.trip_locations enable row level security;
alter table public.booking_messages enable row level security;
alter table public.notifications enable row level security;
alter table public.incident_reports enable row level security;

drop policy if exists "Drivers manage their own vehicles" on public.vehicles;
create policy "Drivers manage their own vehicles"
  on public.vehicles for all
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);

drop policy if exists "Anyone can view active vehicles" on public.vehicles;
create policy "Anyone can view active vehicles"
  on public.vehicles for select
  using (is_active = true);

drop policy if exists "Drivers manage their own rides" on public.rides;
create policy "Drivers manage their own rides"
  on public.rides for all
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);

drop policy if exists "Anyone can view scheduled rides" on public.rides;
create policy "Anyone can view scheduled rides"
  on public.rides for select
  using (status = 'scheduled');

drop policy if exists "Riders view their own requests" on public.ride_requests;
create policy "Riders view their own requests"
  on public.ride_requests for select
  using (auth.uid() = rider_id);

drop policy if exists "Drivers view requests for their rides" on public.ride_requests;
create policy "Drivers view requests for their rides"
  on public.ride_requests for select
  using (
    exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id and rides.driver_id = auth.uid()
    )
  );

drop policy if exists "Riders create requests" on public.ride_requests;
create policy "Riders create requests"
  on public.ride_requests for insert
  with check (auth.uid() = rider_id);

drop policy if exists "Drivers update requests for their rides" on public.ride_requests;
create policy "Drivers update requests for their rides"
  on public.ride_requests for update
  using (
    exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id and rides.driver_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.rides
      where rides.id = ride_requests.ride_id and rides.driver_id = auth.uid()
    )
  );

drop policy if exists "Riders cancel their pending requests" on public.ride_requests;
create policy "Riders cancel their pending requests"
  on public.ride_requests for update
  using (auth.uid() = rider_id and status in ('pending', 'accepted'))
  with check (auth.uid() = rider_id and status in ('pending', 'accepted', 'cancelled'));

drop policy if exists "Drivers can delete unreviewed documents" on public.driver_documents;
create policy "Drivers can delete unreviewed documents"
  on public.driver_documents for delete
  using (auth.uid() = user_id and reviewed_at is null);

drop policy if exists "Admins have full access" on public.driver_documents;
create policy "Admins have full access"
  on public.driver_documents for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Drivers manage their own payout details" on public.driver_payouts;
create policy "Drivers manage their own payout details"
  on public.driver_payouts for all
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);

drop policy if exists "Drivers manage their own info" on public.driver_info;
create policy "Drivers manage their own info"
  on public.driver_info for all
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);

drop policy if exists "Anyone can view driver info" on public.driver_info;
create policy "Anyone can view driver info"
  on public.driver_info for select
  using (true);

drop policy if exists "Riders can view own refund requests" on public.refund_requests;
create policy "Riders can view own refund requests"
  on public.refund_requests for select
  using (auth.uid() = rider_id or public.is_admin());

drop policy if exists "Riders can insert own refund requests" on public.refund_requests;
create policy "Riders can insert own refund requests"
  on public.refund_requests for insert
  with check (auth.uid() = rider_id);

drop policy if exists "Anyone can view ratings" on public.driver_ratings;
create policy "Anyone can view ratings" on public.driver_ratings
  for select using (true);

drop policy if exists "Riders can insert their own ratings" on public.driver_ratings;
create policy "Riders can insert their own ratings" on public.driver_ratings
  for insert with check (auth.uid() = rider_id);

drop policy if exists "Riders can update their own ratings" on public.driver_ratings;
create policy "Riders can update their own ratings" on public.driver_ratings
  for update using (auth.uid() = rider_id)
  with check (auth.uid() = rider_id);

drop policy if exists "Anyone can view responses" on public.rating_responses;
create policy "Anyone can view responses" on public.rating_responses
  for select using (true);

drop policy if exists "Drivers can insert their own responses" on public.rating_responses;
create policy "Drivers can insert their own responses" on public.rating_responses
  for insert with check (auth.uid() = driver_id);

drop policy if exists "Drivers can update their own responses" on public.rating_responses;
create policy "Drivers can update their own responses" on public.rating_responses
  for update using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);

drop policy if exists "Active ride participants can view shared locations" on public.trip_locations;
create policy "Active ride participants can view shared locations"
  on public.trip_locations for select
  using (public.is_active_ride_participant(ride_id));

drop policy if exists "Users can share their own location during an active ride" on public.trip_locations;
create policy "Users can share their own location during an active ride"
  on public.trip_locations for insert
  with check (auth.uid() = user_id and public.is_active_ride_participant(ride_id));

drop policy if exists "Users can update their own shared location" on public.trip_locations;
create policy "Users can update their own shared location"
  on public.trip_locations for update
  using (auth.uid() = user_id and public.is_active_ride_participant(ride_id))
  with check (auth.uid() = user_id and public.is_active_ride_participant(ride_id));

drop policy if exists "Users can stop sharing their own location" on public.trip_locations;
create policy "Users can stop sharing their own location"
  on public.trip_locations for delete using (auth.uid() = user_id);

drop policy if exists "Booking participants can read messages" on public.booking_messages;
create policy "Booking participants can read messages"
  on public.booking_messages for select
  using (public.is_booking_participant(booking_id));

drop policy if exists "Booking participants can send messages as themselves" on public.booking_messages;
create policy "Booking participants can send messages as themselves"
  on public.booking_messages for insert
  with check (
    sender_id = auth.uid() and public.is_booking_participant(booking_id)
  );

drop policy if exists "Users can read their own notifications" on public.notifications;
create policy "Users can read their own notifications"
  on public.notifications for select using (auth.uid() = user_id);

drop policy if exists "Users can mark their own notifications read" on public.notifications;
create policy "Users can mark their own notifications read"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can read their own incident reports" on public.incident_reports;
create policy "Users can read their own incident reports"
  on public.incident_reports for select
  using (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "Users file reports" on public.incident_reports;
drop policy if exists "Users can report incidents for rides they took part in" on public.incident_reports;
create policy "Users can report incidents for rides they took part in"
  on public.incident_reports for insert
  with check (
    auth.uid() = reporter_id and public.can_report_ride_incident(ride_id, booking_id)
  );

drop policy if exists "Admins can update incident reports" on public.incident_reports;
create policy "Admins can update incident reports"
  on public.incident_reports for update
  using (public.is_admin())
  with check (public.is_admin());

grant select, update on public.profiles to authenticated;
grant select, update on public.profiles_private to authenticated;
grant select, insert, update, delete on public.vehicles to authenticated;
grant select, insert, update, delete on public.rides to authenticated;
grant select, insert, update on public.ride_requests to authenticated;
grant select, insert, delete on public.driver_documents to authenticated;
grant select, insert, update, delete on public.driver_payouts to authenticated;
grant select, insert, update, delete on public.driver_info to authenticated;
grant select, insert on public.refund_requests to authenticated;
grant select, insert, update on public.driver_ratings to authenticated;
grant select, insert, update on public.rating_responses to authenticated;
grant select, insert, update, delete on public.trip_locations to authenticated;
grant select, insert on public.booking_messages to authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant select, insert, update on public.incident_reports to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-photos',
  'vehicle-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Drivers upload their own vehicle photos" on storage.objects;
create policy "Drivers upload their own vehicle photos"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Drivers view their own vehicle photos" on storage.objects;
create policy "Drivers view their own vehicle photos"
  on storage.objects for select
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Admins view vehicle photos" on storage.objects;
create policy "Admins view vehicle photos"
  on storage.objects for select
  using (bucket_id = 'vehicle-photos' and public.is_admin());

drop policy if exists "Drivers update their own vehicle photos" on storage.objects;
create policy "Drivers update their own vehicle photos"
  on storage.objects for update
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Drivers delete their own vehicle photos" on storage.objects;
create policy "Drivers delete their own vehicle photos"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
