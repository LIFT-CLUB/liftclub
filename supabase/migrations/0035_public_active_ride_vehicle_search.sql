grant select (
  id,
  make,
  model,
  year,
  colour,
  registration_number,
  is_active
)
on public.vehicles
to anon;
