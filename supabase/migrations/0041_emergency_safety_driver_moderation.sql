create or replace function public.is_approved_driver(target_driver_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target_driver_id
      and p.role = 'driver'
      and p.driver_status = 'approved'
  );
$$;

revoke all on function public.is_approved_driver(uuid) from public;
grant execute on function public.is_approved_driver(uuid) to anon, authenticated;

drop policy if exists "Drivers manage their own rides" on public.rides;
create policy "Drivers view their own rides"
  on public.rides for select
  using (auth.uid() = driver_id);
create policy "Approved drivers create rides"
  on public.rides for insert
  with check (auth.uid() = driver_id and public.is_approved_driver(driver_id));
create policy "Drivers update their own rides"
  on public.rides for update
  using (auth.uid() = driver_id)
  with check (auth.uid() = driver_id);
create policy "Drivers delete their own rides"
  on public.rides for delete
  using (auth.uid() = driver_id);

drop policy if exists "Anyone can view compliant scheduled rides" on public.rides;
create policy "Anyone can view compliant scheduled rides"
  on public.rides for select
  using (
    status = 'scheduled'
    and public.vehicle_compliance_is_current(vehicle_id)
    and public.is_approved_driver(driver_id)
  );

create or replace function public.is_ride_rider(target_ride_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ride_requests rr
    where rr.ride_id = target_ride_id
      and rr.rider_id = auth.uid()
  );
$$;

revoke all on function public.is_ride_rider(uuid) from public;
grant execute on function public.is_ride_rider(uuid) to authenticated;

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

create or replace function public.require_active_driver_for_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_driver_id uuid;
begin
  select r.driver_id into target_driver_id
  from public.rides r
  where r.id = new.ride_id;

  if target_driver_id is null or not public.is_approved_driver(target_driver_id) then
    raise exception 'This driver is not currently accepting ride requests.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists require_active_driver_for_new_request on public.ride_requests;
create trigger require_active_driver_for_new_request
  before insert on public.ride_requests
  for each row execute function public.require_active_driver_for_new_request();

create or replace function public.require_active_driver_for_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_driver_id uuid;
begin
  if new.status = 'accepted' and old.status is distinct from new.status then
    select r.driver_id into target_driver_id
    from public.rides r
    where r.id = new.ride_id;

    if target_driver_id is null or not public.is_approved_driver(target_driver_id) then
      raise exception 'Suspended drivers cannot accept ride requests.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists require_active_driver_for_acceptance on public.ride_requests;
create trigger require_active_driver_for_acceptance
  before update of status on public.ride_requests
  for each row execute function public.require_active_driver_for_acceptance();

alter table public.incident_reports
  drop constraint if exists incident_reports_category_check;
alter table public.incident_reports
  add constraint incident_reports_category_check
  check (category in (
    'sos',
    'safety_concern',
    'harassment',
    'vehicle_issue',
    'other',
    'unsafe_driving',
    'vehicle_problem',
    'no_show',
    'customer_complaint',
    'driver_complaint'
  ));

drop policy if exists "Users can report incidents for rides they took part in"
  on public.incident_reports;
create policy "Users can report incidents for rides they took part in"
  on public.incident_reports for insert
  with check (
    auth.uid() = reporter_id
    and category not in ('customer_complaint', 'driver_complaint')
    and public.can_report_ride_incident(ride_id, booking_id)
  );

create or replace function public.submit_user_complaint(complaint_message text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  profile_role text;
  report_id uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in to submit a complaint.' using errcode = '42501';
  end if;
  if complaint_message is null
    or char_length(trim(complaint_message)) not between 1 and 2000
  then
    raise exception 'Describe your complaint in 1 to 2,000 characters.'
      using errcode = '22023';
  end if;

  select p.role into profile_role
  from public.profiles p
  where p.id = current_user_id;

  if profile_role = 'rider' then
    profile_role := 'customer_complaint';
  elsif profile_role = 'driver' then
    profile_role := 'driver_complaint';
  else
    raise exception 'Only customers and drivers can submit complaints.'
      using errcode = '42501';
  end if;

  insert into public.incident_reports (
    reporter_id, category, description
  ) values (
    current_user_id, profile_role, trim(complaint_message)
  )
  returning id into report_id;

  return report_id;
end;
$$;

revoke all on function public.submit_user_complaint(text) from public, anon;
grant execute on function public.submit_user_complaint(text) to authenticated;

create table public.driver_warnings (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  issued_by uuid not null references public.profiles(id),
  message text not null check (char_length(trim(message)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index driver_warnings_driver_created_idx
  on public.driver_warnings (driver_id, created_at desc);

alter table public.driver_warnings enable row level security;
revoke all on public.driver_warnings from anon, authenticated;
grant select on public.driver_warnings to authenticated;

create policy "Drivers can read their own warnings"
  on public.driver_warnings for select
  using (auth.uid() = driver_id);
create policy "Admins can read driver warnings"
  on public.driver_warnings for select
  using (public.is_app_admin());

alter table public.notifications
  drop constraint if exists notifications_notification_type_check;
alter table public.notifications
  add constraint notifications_notification_type_check
  check (notification_type in (
    'ride_request',
    'booking_update',
    'message',
    'safety_report',
    'driver_verification',
    'announcement',
    'driver_warning',
    'driver_status',
    'emergency_location'
  ));

create or replace function public.admin_send_driver_warning(
  target_driver_id uuid,
  warning_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_admin_id uuid := auth.uid();
  warning_id uuid;
begin
  if current_admin_id is null or not public.is_app_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if warning_message is null
    or char_length(trim(warning_message)) not between 1 and 1000
  then
    raise exception 'Enter a warning of 1 to 1,000 characters.'
      using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = target_driver_id and p.role = 'driver'
  ) then
    raise exception 'Driver account not found.' using errcode = 'P0002';
  end if;

  insert into public.driver_warnings (driver_id, issued_by, message)
  values (target_driver_id, current_admin_id, trim(warning_message))
  returning id into warning_id;

  insert into public.notifications (user_id, notification_type, title, body)
  values (
    target_driver_id,
    'driver_warning',
    'Warning from LiftClub',
    trim(warning_message)
  );

  return warning_id;
end;
$$;

revoke all on function public.admin_send_driver_warning(uuid, text) from public, anon;
grant execute on function public.admin_send_driver_warning(uuid, text) to authenticated;

create or replace function public.admin_set_driver_suspension(
  target_driver_id uuid,
  should_suspend boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  next_status text;
begin
  if auth.uid() is null or not public.is_app_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;
  if should_suspend is null then
    raise exception 'Choose whether to suspend or reinstate this driver.'
      using errcode = '22023';
  end if;

  select p.driver_status::text into current_status
  from public.profiles p
  where p.id = target_driver_id and p.role = 'driver'
  for update;

  if not found then
    return 'not_driver';
  end if;
  if should_suspend and current_status <> 'approved' then
    return 'not_approved';
  end if;
  if not should_suspend and current_status <> 'suspended' then
    return 'not_suspended';
  end if;

  next_status := case when should_suspend then 'suspended' else 'approved' end;
  update public.profiles
  set driver_status = next_status::public.driver_status
  where id = target_driver_id;

  insert into public.notifications (user_id, notification_type, title, body)
  values (
    target_driver_id,
    'driver_status',
    case when should_suspend then 'Driver access suspended' else 'Driver access reinstated' end,
    case
      when should_suspend then
        'You cannot publish rides or accept new bookings while suspended. Existing rides and trip records are preserved. Contact LiftClub support if you believe this is a mistake.'
      else
        'Your driver access has been reinstated. Standard verification and vehicle compliance checks still apply.'
    end
  );

  return next_status;
end;
$$;

revoke all on function public.admin_set_driver_suspension(uuid, boolean) from public, anon;
grant execute on function public.admin_set_driver_suspension(uuid, boolean) to authenticated;

create table public.emergency_location_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  share_token uuid not null unique default gen_random_uuid(),
  latitude double precision,
  longitude double precision,
  location_updated_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  constraint emergency_location_coordinates_check check (
    (
      ended_at is null
      and latitude is not null
      and longitude is not null
      and latitude between -90 and 90
      and longitude between -180 and 180
    )
    or (ended_at is not null and latitude is null and longitude is null)
  )
);

create unique index emergency_location_one_active_share_per_user_idx
  on public.emergency_location_shares (user_id)
  where ended_at is null;
create index emergency_location_active_updated_idx
  on public.emergency_location_shares (location_updated_at desc)
  where ended_at is null;

alter table public.emergency_location_shares enable row level security;
revoke all on public.emergency_location_shares from anon, authenticated;
grant select (
  id, user_id, latitude, longitude, location_updated_at, started_at, ended_at
) on public.emergency_location_shares to authenticated;

create policy "Users can read their own emergency location share"
  on public.emergency_location_shares for select
  using (auth.uid() = user_id);
create policy "Admins can read active emergency location shares"
  on public.emergency_location_shares for select
  using (public.is_app_admin() and ended_at is null);

create or replace function public.get_my_active_emergency_location_share()
returns table (
  share_token uuid,
  location_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.share_token, s.location_updated_at
  from public.emergency_location_shares s
  where s.user_id = auth.uid() and s.ended_at is null;
$$;

create or replace function public.start_emergency_location_share(
  initial_latitude double precision,
  initial_longitude double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  active_share_token uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in to share your emergency location.' using errcode = '42501';
  end if;
  if initial_latitude is null or initial_latitude not between -90 and 90
    or initial_longitude is null or initial_longitude not between -180 and 180
  then
    raise exception 'The current location is invalid.' using errcode = '22023';
  end if;

  select s.share_token into active_share_token
  from public.emergency_location_shares s
  where s.user_id = current_user_id and s.ended_at is null
  for update;

  if found then
    update public.emergency_location_shares
    set latitude = initial_latitude,
        longitude = initial_longitude,
        location_updated_at = now()
    where share_token = active_share_token;
    return active_share_token;
  end if;

  insert into public.emergency_location_shares (
    user_id, latitude, longitude
  ) values (
    current_user_id, initial_latitude, initial_longitude
  )
  returning share_token into active_share_token;

  insert into public.notifications (user_id, notification_type, title, body)
  select p.id, 'emergency_location', 'Emergency location sharing started',
    'A user has started a live emergency location share. Review the active location queue.'
  from public.profiles p
  where p.role = 'admin';

  return active_share_token;
exception
  when unique_violation then
    select s.share_token into active_share_token
    from public.emergency_location_shares s
    where s.user_id = current_user_id and s.ended_at is null
    for update;
    if active_share_token is null then
      raise;
    end if;
    update public.emergency_location_shares
    set latitude = initial_latitude,
        longitude = initial_longitude,
        location_updated_at = now()
    where share_token = active_share_token;
    return active_share_token;
end;
$$;

create or replace function public.update_emergency_location_share(
  target_share_token uuid,
  next_latitude double precision,
  next_longitude double precision
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in to update your emergency location.' using errcode = '42501';
  end if;
  if next_latitude is null or next_latitude not between -90 and 90
    or next_longitude is null or next_longitude not between -180 and 180
  then
    raise exception 'The current location is invalid.' using errcode = '22023';
  end if;

  update public.emergency_location_shares
  set latitude = next_latitude,
      longitude = next_longitude,
      location_updated_at = now()
  where share_token = target_share_token
    and user_id = auth.uid()
    and ended_at is null
  returning location_updated_at into updated_at;

  return updated_at;
end;
$$;

create or replace function public.stop_emergency_location_share()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to stop emergency location sharing.' using errcode = '42501';
  end if;

  update public.emergency_location_shares
  set latitude = null,
      longitude = null,
      ended_at = now(),
      location_updated_at = now()
  where user_id = auth.uid() and ended_at is null;

  return found;
end;
$$;

create or replace function public.get_emergency_location_by_token(target_share_token uuid)
returns table (
  latitude double precision,
  longitude double precision,
  is_active boolean,
  location_updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.latitude, s.longitude, s.ended_at is null, s.location_updated_at
  from public.emergency_location_shares s
  where s.share_token = target_share_token;
$$;

revoke all on function public.start_emergency_location_share(double precision, double precision) from public, anon;
revoke all on function public.update_emergency_location_share(uuid, double precision, double precision) from public, anon;
revoke all on function public.stop_emergency_location_share() from public, anon;
revoke all on function public.get_emergency_location_by_token(uuid) from public;
revoke all on function public.get_my_active_emergency_location_share() from public, anon;
grant execute on function public.start_emergency_location_share(double precision, double precision) to authenticated;
grant execute on function public.update_emergency_location_share(uuid, double precision, double precision) to authenticated;
grant execute on function public.stop_emergency_location_share() to authenticated;
grant execute on function public.get_emergency_location_by_token(uuid) to anon, authenticated;
grant execute on function public.get_my_active_emergency_location_share() to authenticated;
