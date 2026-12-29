grant select (id, full_name) on public.profiles to anon;

drop policy if exists "Anonymous users can view drivers with active rides"
  on public.profiles;
create policy "Anonymous users can view drivers with active rides"
  on public.profiles for select
  to anon
  using (
    role = 'driver'::public.user_role
    and driver_status = 'approved'::public.driver_status
    and exists (
      select 1
      from public.rides r
      where r.driver_id = profiles.id
        and r.status = 'scheduled'
        and r.available_seats > 0
        and r.departure_time > now()
        and public.vehicle_compliance_is_current(r.vehicle_id)
    )
  );
