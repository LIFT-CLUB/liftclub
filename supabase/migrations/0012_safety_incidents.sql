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
            select 1
            from public.ride_requests rr
            where rr.ride_id = r.id
              and rr.rider_id = auth.uid()
          )
        )
        and (
          target_booking_id is null
          or exists (
            select 1
            from public.ride_requests rr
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

create table public.incident_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  ride_id uuid references public.rides(id) on delete set null,
  booking_id uuid references public.ride_requests(id) on delete set null,
  category text not null check (
    category in ('sos', 'safety_concern', 'harassment', 'vehicle_issue', 'other')
  ),
  description text not null check (char_length(description) between 1 and 2000),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);

create index incident_reports_reporter_created_idx
  on public.incident_reports (reporter_id, created_at desc);
create index incident_reports_status_created_idx
  on public.incident_reports (status, created_at);

alter table public.incident_reports enable row level security;
grant select, insert on public.incident_reports to authenticated;
revoke update, delete on public.incident_reports from authenticated;
grant update (status, reviewed_at, reviewed_by) on public.incident_reports to authenticated;

create policy "Users can read their own incident reports"
  on public.incident_reports for select
  using (auth.uid() = reporter_id or public.is_admin());

create policy "Users can report incidents for rides they took part in"
  on public.incident_reports for insert
  with check (
    auth.uid() = reporter_id
    and public.can_report_ride_incident(ride_id, booking_id)
  );

create policy "Admins can update incident reports"
  on public.incident_reports for update
  using (public.is_admin())
  with check (public.is_admin());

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

create trigger notify_admins_of_safety_report
  after insert on public.incident_reports
  for each row execute function public.notify_admins_of_safety_report();
