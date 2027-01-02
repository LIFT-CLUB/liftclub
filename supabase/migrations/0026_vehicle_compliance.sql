alter table public.driver_documents
  add column if not exists vehicle_id uuid references public.vehicles(id) on delete cascade,
  add column if not exists document_date date,
  add column if not exists expires_on date,
  add column if not exists checklist_item text,
  add column if not exists checked_at timestamptz;

drop index if exists public.driver_documents_unique;
create unique index driver_documents_personal_unique
  on public.driver_documents (user_id, document_type)
  where vehicle_id is null;
create unique index driver_documents_vehicle_unique
  on public.driver_documents (user_id, vehicle_id, document_type)
  where vehicle_id is not null and checklist_item is null;
create unique index driver_documents_checklist_unique
  on public.driver_documents (vehicle_id, checklist_item)
  where vehicle_id is not null and checklist_item is not null;

drop policy if exists "Drivers can replace expired vehicle documents" on public.driver_documents;
create policy "Drivers can replace expired vehicle documents"
  on public.driver_documents for update
  using (
    auth.uid() = user_id
    and vehicle_id is not null
    and (
      rejection_reason is not null
      or (
        reviewed_at is not null
        and (
          expires_on < current_date
          or document_date < current_date - interval '12 months'
          or checked_at < now() - interval '30 days'
        )
      )
    )
  )
  with check (
    auth.uid() = user_id
    and vehicle_id is not null
    and reviewed_at is null
    and reviewed_by is null
  );

drop policy if exists "Drivers can delete their own document uploads" on storage.objects;
create policy "Drivers can delete their own document uploads"
  on storage.objects for delete
  using (
    bucket_id = 'driver-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

alter table public.driver_documents
  drop constraint if exists driver_documents_vehicle_fields_valid,
  add constraint driver_documents_vehicle_fields_valid check (
    (vehicle_id is null and document_date is null and expires_on is null and checklist_item is null and checked_at is null)
    or (
      vehicle_id is not null
      and document_type::text in ('vehicle_registration', 'licence_disc', 'insurance', 'roadworthy_certificate')
      and (
        (document_type::text = 'vehicle_registration'
          and document_date is null and expires_on is null and checklist_item is null and checked_at is null)
        or (document_type::text in ('licence_disc', 'insurance')
          and document_date is null and expires_on is not null and checklist_item is null and checked_at is null)
        or (document_type::text = 'roadworthy_certificate'
          and (
            (document_date is not null and expires_on is null and checklist_item is null and checked_at is null)
            or (document_date is null and expires_on is null
              and checklist_item in ('tyres', 'brakes', 'lights', 'seatbelts')
              and checked_at is not null)
          ))
      )
    )
  );

create or replace function public.validate_driver_document_vehicle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.checked_at is not null and new.checked_at > now() then
    raise exception 'Vehicle checklist timestamps cannot be in the future.'
      using errcode = '22023';
  end if;

  if new.vehicle_id is null then
    if new.document_type::text in ('vehicle_registration', 'licence_disc', 'insurance', 'roadworthy_certificate') then
      raise exception 'Vehicle documents must be linked to a vehicle.'
        using errcode = '22023';
    end if;
    return new;
  end if;

  if new.document_type::text not in ('vehicle_registration', 'licence_disc', 'insurance', 'roadworthy_certificate')
    or not exists (
      select 1
      from public.vehicles v
      where v.id = new.vehicle_id and v.driver_id = new.user_id
    )
  then
    raise exception 'Choose a vehicle owned by this driver and a supported vehicle document type.'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_driver_document_vehicle on public.driver_documents;
create trigger validate_driver_document_vehicle
  before insert or update on public.driver_documents
  for each row execute function public.validate_driver_document_vehicle();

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
  if new.vehicle_id is not null then
    return new;
  end if;

  select driver_status into current_status
  from public.profiles
  where id = new.user_id;

  if current_status in ('not_submitted', 'rejected') then
    select count(distinct document_type) into doc_count
    from public.driver_documents
    where user_id = new.user_id
      and vehicle_id is null
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo');

    if doc_count >= 3 then
      update public.profiles
      set driver_status = 'pending'
      where id = new.user_id and driver_status = current_status;
    end if;
  end if;
  return new;
end;
$$;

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
    and vehicle_id is null
    and document_type::text in ('id_document', 'drivers_licence', 'profile_photo')
  for update;
  if driver_user_id is null then
    raise exception 'Driver identity document not found.' using errcode = 'P0002';
  end if;

  update public.driver_documents
  set reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = case
        when decision = 'reject' then left(trim(rejection_reason), 500)
        else null
      end
  where id = target_document_id;

  if decision = 'reject' then
    update public.profiles
    set driver_status = 'rejected'
    where id = driver_user_id and role = 'driver';
  else
    select count(*) into total_documents
    from public.driver_documents
    where user_id = driver_user_id
      and vehicle_id is null
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo');

    select count(*) into outstanding_documents
    from public.driver_documents
    where user_id = driver_user_id
      and vehicle_id is null
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo')
      and (reviewed_at is null or rejection_reason is not null);

    if total_documents = 3 and outstanding_documents = 0 then
      update public.profiles
      set driver_status = 'approved'
      where id = driver_user_id and role = 'driver';
    else
      update public.profiles
      set driver_status = 'pending'
      where id = driver_user_id and role = 'driver';
    end if;
  end if;

  select driver_status::text into final_status
  from public.profiles
  where id = driver_user_id;
  return final_status;
end;
$$;

revoke all on function public.review_driver_document(uuid, text, text) from public, anon;
grant execute on function public.review_driver_document(uuid, text, text) to authenticated;

create or replace function public.review_vehicle_compliance_document(
  target_document_id uuid,
  decision text,
  rejection_reason text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can review vehicle compliance documents.'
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

  update public.driver_documents
  set reviewed_at = now(),
      reviewed_by = auth.uid(),
      rejection_reason = case
        when decision = 'reject' then left(trim(rejection_reason), 500)
        else null
      end
  where id = target_document_id and vehicle_id is not null;

  if not found then
    raise exception 'Vehicle compliance document not found.' using errcode = 'P0002';
  end if;

  if decision = 'approve' then
    update public.vehicles v
    set is_active = true
    where v.id = (
      select vehicle_id from public.driver_documents where id = target_document_id
    )
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'vehicle_registration'
          and d.reviewed_at is not null and d.rejection_reason is null
      )
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'licence_disc'
          and d.reviewed_at is not null and d.rejection_reason is null
          and d.expires_on >= current_date
      )
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'insurance'
          and d.reviewed_at is not null and d.rejection_reason is null
          and d.expires_on >= current_date
      )
      and (
        exists (
          select 1 from public.driver_documents d
          where d.vehicle_id = v.id
            and d.document_type::text = 'roadworthy_certificate'
            and d.checklist_item is null
            and d.document_date between current_date - interval '12 months' and current_date
            and d.reviewed_at is not null and d.rejection_reason is null
        )
        or (
          select count(distinct d.checklist_item) from public.driver_documents d
          where d.vehicle_id = v.id
            and d.document_type::text = 'roadworthy_certificate'
            and d.checklist_item in ('tyres', 'brakes', 'lights', 'seatbelts')
            and d.checked_at >= now() - interval '30 days'
            and d.reviewed_at is not null and d.rejection_reason is null
        ) = 4
      );
  end if;
  return decision;
end;
$$;

revoke all on function public.review_vehicle_compliance_document(uuid, text, text) from public, anon;
grant execute on function public.review_vehicle_compliance_document(uuid, text, text) to authenticated;

create or replace function public.vehicle_compliance_is_current(target_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.vehicles v
    where v.id = target_vehicle_id
      and v.is_active
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'vehicle_registration'
          and d.reviewed_at is not null and d.rejection_reason is null
      )
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'licence_disc'
          and d.reviewed_at is not null and d.rejection_reason is null
          and d.expires_on >= current_date
      )
      and exists (
        select 1 from public.driver_documents d
        where d.vehicle_id = v.id
          and d.document_type::text = 'insurance'
          and d.reviewed_at is not null and d.rejection_reason is null
          and d.expires_on >= current_date
      )
      and (
        exists (
          select 1 from public.driver_documents d
          where d.vehicle_id = v.id
            and d.document_type::text = 'roadworthy_certificate'
            and d.checklist_item is null
            and d.document_date between current_date - interval '12 months' and current_date
            and d.reviewed_at is not null and d.rejection_reason is null
        )
        or (
          select count(distinct d.checklist_item) from public.driver_documents d
          where d.vehicle_id = v.id
            and d.document_type::text = 'roadworthy_certificate'
            and d.checklist_item in ('tyres', 'brakes', 'lights', 'seatbelts')
            and d.checked_at >= now() - interval '30 days'
            and d.reviewed_at is not null and d.rejection_reason is null
        ) = 4
      )
  );
$$;

revoke all on function public.vehicle_compliance_is_current(uuid) from public;
grant execute on function public.vehicle_compliance_is_current(uuid) to anon, authenticated;

create or replace function public.require_vehicle_compliance_for_ride()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  vehicle_owner uuid;
begin
  select driver_id into vehicle_owner
  from public.vehicles
  where id = new.vehicle_id and is_active;

  if vehicle_owner is null or vehicle_owner <> new.driver_id then
    raise exception 'Choose one of your active vehicles.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.driver_documents d
    where d.vehicle_id = new.vehicle_id
      and d.user_id = new.driver_id
      and d.document_type::text = 'vehicle_registration'
      and d.reviewed_at is not null
      and d.rejection_reason is null
  ) then
    raise exception 'Upload an approved vehicle registration document before publishing rides.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.driver_documents d
    where d.vehicle_id = new.vehicle_id
      and d.user_id = new.driver_id
      and d.document_type::text = 'licence_disc'
      and d.reviewed_at is not null
      and d.rejection_reason is null
      and d.expires_on >= current_date
  ) then
    raise exception 'Upload an approved, current licence disc before publishing rides.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.driver_documents d
    where d.vehicle_id = new.vehicle_id
      and d.user_id = new.driver_id
      and d.document_type::text = 'insurance'
      and d.reviewed_at is not null
      and d.rejection_reason is null
      and d.expires_on >= current_date
  ) then
    raise exception 'Upload approved, current insurance documentation before publishing rides.'
      using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.driver_documents d
    where d.vehicle_id = new.vehicle_id
      and d.user_id = new.driver_id
      and d.document_type::text = 'roadworthy_certificate'
      and d.checklist_item is null
      and d.document_date between current_date - interval '12 months' and current_date
      and d.reviewed_at is not null
      and d.rejection_reason is null
  ) and (
    select count(distinct d.checklist_item) from public.driver_documents d
    where d.vehicle_id = new.vehicle_id
      and d.user_id = new.driver_id
      and d.document_type::text = 'roadworthy_certificate'
      and d.checklist_item in ('tyres', 'brakes', 'lights', 'seatbelts')
      and d.checked_at >= now() - interval '30 days'
      and d.reviewed_at is not null
      and d.rejection_reason is null
  ) <> 4 then
    raise exception 'Upload either an approved roadworthy certificate from the last 12 months or an approved checklist dated within 30 days.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists require_vehicle_compliance_for_ride on public.rides;
create trigger require_vehicle_compliance_for_ride
  before insert or update of vehicle_id, driver_id on public.rides
  for each row execute function public.require_vehicle_compliance_for_ride();

create or replace function public.require_vehicle_recheck_after_incident()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  incident_ride_id uuid;
  target_vehicle_id uuid;
begin
  if new.category <> 'vehicle_issue' then
    return new;
  end if;

  incident_ride_id := new.ride_id;
  if incident_ride_id is null and new.booking_id is not null then
    select ride_id into incident_ride_id
    from public.ride_requests
    where id = new.booking_id;
  end if;

  if incident_ride_id is null then
    return new;
  end if;

  select vehicle_id into target_vehicle_id
  from public.rides
  where id = incident_ride_id;
  if target_vehicle_id is null then
    return new;
  end if;

  update public.driver_documents
  set reviewed_at = null,
      reviewed_by = null,
      rejection_reason = 'Re-review required following a vehicle safety report.'
  where vehicle_id = target_vehicle_id;
  update public.vehicles
  set is_active = false,
      updated_at = now()
  where id = target_vehicle_id;
  return new;
end;
$$;

drop trigger if exists require_vehicle_recheck_after_incident on public.incident_reports;
create trigger require_vehicle_recheck_after_incident
  after insert on public.incident_reports
  for each row execute function public.require_vehicle_recheck_after_incident();

drop policy if exists "Anyone can view scheduled rides" on public.rides;
create policy "Anyone can view compliant scheduled rides"
  on public.rides for select
  using (
    status = 'scheduled'
    and public.vehicle_compliance_is_current(vehicle_id)
  );

drop policy if exists "Riders create requests" on public.ride_requests;
create policy "Riders create requests for compliant rides"
  on public.ride_requests for insert
  with check (
    auth.uid() = rider_id
    and exists (
      select 1 from public.rides r
      where r.id = ride_id
        and r.status = 'scheduled'
        and r.departure_time > now()
        and r.available_seats >= seats_requested
        and public.vehicle_compliance_is_current(r.vehicle_id)
    )
  );

create or replace function public.require_vehicle_compliance_for_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_vehicle_id uuid;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then
      return new;
    end if;
  elsif new.status <> 'accepted' or old.status = 'accepted' then
    return new;
  end if;

  select r.vehicle_id into target_vehicle_id
  from public.rides r
  where r.id = new.ride_id;
  if target_vehicle_id is null or not public.vehicle_compliance_is_current(target_vehicle_id) then
    raise exception 'This vehicle does not have current approved compliance documents.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists require_vehicle_compliance_for_new_request on public.ride_requests;
create trigger require_vehicle_compliance_for_new_request
  before insert on public.ride_requests
  for each row execute function public.require_vehicle_compliance_for_acceptance();

drop trigger if exists require_vehicle_compliance_for_acceptance on public.ride_requests;
create trigger require_vehicle_compliance_for_acceptance
  before update of status on public.ride_requests
  for each row execute function public.require_vehicle_compliance_for_acceptance();

revoke all on function public.require_vehicle_compliance_for_acceptance() from public, anon, authenticated;

revoke all on function public.validate_driver_document_vehicle() from public, anon, authenticated;
revoke all on function public.update_driver_status_on_documents() from public, anon, authenticated;
revoke all on function public.require_vehicle_compliance_for_ride() from public, anon, authenticated;
revoke all on function public.require_vehicle_recheck_after_incident() from public, anon, authenticated;
