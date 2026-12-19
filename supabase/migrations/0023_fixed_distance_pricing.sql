alter table public.rides
  add column if not exists price_per_seat_cents integer,
  add column if not exists driver_payout_per_seat_cents integer,
  add column if not exists company_margin_per_seat_cents integer,
  add column if not exists route_distance_meters integer;

update public.rides
set price_per_seat_cents = coalesce(price_per_seat_cents, price_per_seat * 100),
    driver_payout_per_seat_cents = coalesce(driver_payout_per_seat_cents, price_per_seat * 100),
    company_margin_per_seat_cents = coalesce(company_margin_per_seat_cents, 0);

alter table public.rides
  alter column price_per_seat_cents set not null,
  alter column driver_payout_per_seat_cents set not null,
  alter column company_margin_per_seat_cents set not null,
  add constraint rides_price_cents_positive check (price_per_seat_cents > 0),
  add constraint rides_payout_cents_nonnegative check (driver_payout_per_seat_cents >= 0),
  add constraint rides_margin_cents_nonnegative check (company_margin_per_seat_cents >= 0),
  add constraint rides_pricing_split_matches check (
    price_per_seat_cents = driver_payout_per_seat_cents + company_margin_per_seat_cents
  ),
  add constraint rides_route_distance_positive check (
    route_distance_meters is null or route_distance_meters > 0
  );

comment on column public.rides.route_distance_meters is
  'Driving distance used to calculate the fixed per-seat fare; null marks a legacy ride.';
