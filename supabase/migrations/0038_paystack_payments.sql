create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.ride_requests(id) on delete cascade,
  rider_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'paystack'
    check (provider in ('paystack', 'cash')),
  reference text not null unique,
  access_code text,
  authorization_url text,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'ZAR',
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'abandoned', 'refunded', 'cash_pending', 'cash_paid')),
  paystack_status text,
  paid_at timestamptz,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_transactions_booking_id
  on public.payment_transactions(booking_id);
create index if not exists payment_transactions_rider_id
  on public.payment_transactions(rider_id);
create index if not exists payment_transactions_status
  on public.payment_transactions(status);

alter table public.payment_transactions enable row level security;

drop policy if exists "Riders view own payment transactions"
  on public.payment_transactions;
create policy "Riders view own payment transactions"
  on public.payment_transactions for select
  using (auth.uid() = rider_id);

drop policy if exists "Riders create own payment transactions"
  on public.payment_transactions;
create policy "Riders create own payment transactions"
  on public.payment_transactions for insert
  with check (auth.uid() = rider_id);

drop policy if exists "Riders update own payment transactions"
  on public.payment_transactions;
create policy "Riders update own payment transactions"
  on public.payment_transactions for update
  using (auth.uid() = rider_id)
  with check (auth.uid() = rider_id);
