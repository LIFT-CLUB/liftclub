-- Refund requests table
create table if not exists refund_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references ride_requests(id) on delete cascade,
  rider_id uuid not null references profiles(id) on delete cascade,
  reason text not null,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Index for quick lookup by rider
create index if not exists idx_refund_requests_rider_id on refund_requests(rider_id);

-- Index for quick lookup by booking
create index if not exists idx_refund_requests_booking_id on refund_requests(booking_id);

-- RLS policies
alter table refund_requests enable row level security;

-- Riders can view their own refund requests
create policy "Riders can view own refund requests"
  on refund_requests for select
  using (auth.uid() = rider_id);

-- Riders can insert their own refund requests
create policy "Riders can insert own refund requests"
  on refund_requests for insert
  with check (auth.uid() = rider_id);

-- Function to increment available seats when a booking is cancelled
create or replace function increment_available_seats(ride_id uuid, seats int)
returns void as $$
begin
  update rides
  set available_seats = available_seats + seats
  where id = ride_id;
end;
$$ language plpgsql security definer;
