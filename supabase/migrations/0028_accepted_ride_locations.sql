grant select on public.rides to anon, authenticated;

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
      and r.status in ('scheduled', 'in_progress')
      and (
        r.driver_id = auth.uid()
        or exists (
          select 1
          from public.ride_requests rr
          where rr.ride_id = r.id
            and rr.rider_id = auth.uid()
            and rr.status = 'accepted'
        )
      )
  );
$$;

revoke all on function public.is_active_ride_participant(uuid) from public;
grant execute on function public.is_active_ride_participant(uuid) to authenticated;
