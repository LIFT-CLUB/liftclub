drop policy if exists "Read scheduled, own or booked rides" on public.rides;
drop policy if exists "Riders can view rides they requested" on public.rides;
drop policy if exists "Read own or booked rides" on public.rides;
create policy "Read own or booked rides"
  on public.rides for select
  to authenticated
  using (
    auth.uid() = driver_id
    or public.is_ride_rider(id)
    or public.is_app_admin()
  );
