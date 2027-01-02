alter table public.driver_documents
  add column if not exists review_note text,
  add column if not exists registration_document_type text;

alter table public.driver_documents
  drop constraint if exists driver_documents_registration_document_type_valid,
  add constraint driver_documents_registration_document_type_valid check (
    registration_document_type is null
    or (
      registration_document_type in ('green_book', 'smart_card')
      and document_type::text = 'vehicle_registration'
      and vehicle_id is not null
    )
  );

create table if not exists public.driver_document_review_events (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  driver_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  document_type text not null,
  decision text not null check (decision in ('approve', 'reject', 'request_replacement')),
  note text,
  reviewed_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists driver_document_review_events_document_idx
  on public.driver_document_review_events (document_id, created_at desc);

alter table public.driver_document_review_events enable row level security;
grant select on public.driver_document_review_events to authenticated;

drop policy if exists "Administrators can view document review history"
  on public.driver_document_review_events;
create policy "Administrators can view document review history"
  on public.driver_document_review_events for select
  using (public.is_app_admin() or public.is_admin());

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_app_admin() or exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "Drivers can replace reviewed driver documents"
  on public.driver_documents;
create policy "Drivers can replace reviewed driver documents"
  on public.driver_documents for update
  using (
    auth.uid() = user_id
    and vehicle_id is null
    and (rejection_reason is not null or review_note is not null)
  )
  with check (
    auth.uid() = user_id
    and vehicle_id is null
    and reviewed_at is null
    and reviewed_by is null
    and rejection_reason is null
    and review_note is null
  );

drop policy if exists "Drivers can replace expired vehicle documents"
  on public.driver_documents;
create policy "Drivers can replace reviewed vehicle documents"
  on public.driver_documents for update
  using (
    auth.uid() = user_id
    and vehicle_id is not null
    and (
      rejection_reason is not null
      or review_note is not null
      or expires_on < current_date
      or document_date < current_date - interval '12 months'
      or checked_at < now() - interval '30 days'
    )
  )
  with check (
    auth.uid() = user_id
    and vehicle_id is not null
    and reviewed_at is null
    and reviewed_by is null
    and rejection_reason is null
    and review_note is null
  );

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
  document_kind text;
  total_documents integer;
  outstanding_documents integer;
  final_status text;
  feedback text := nullif(left(trim(coalesce(rejection_reason, '')), 500), '');
  notification_title text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can review driver documents.'
      using errcode = '42501';
  end if;
  if decision not in ('approve', 'reject', 'request_replacement') then
    raise exception 'Invalid document decision.' using errcode = '22023';
  end if;
  if decision in ('reject', 'request_replacement') and feedback is null then
    raise exception 'Add clear feedback before rejecting or requesting a replacement.'
      using errcode = '22023';
  end if;

  select user_id, document_type::text
  into driver_user_id, document_kind
  from public.driver_documents
  where id = target_document_id and vehicle_id is null
    and document_type::text in ('id_document', 'drivers_licence', 'profile_photo')
  for update;
  if driver_user_id is null then
    raise exception 'Driver document not found.' using errcode = 'P0002';
  end if;

  update public.driver_documents
  set reviewed_at = case when decision = 'request_replacement' then null else now() end,
      reviewed_by = case when decision = 'request_replacement' then null else auth.uid() end,
      rejection_reason = case when decision = 'reject' then feedback else null end,
      review_note = case when decision = 'request_replacement' then feedback else null end
  where id = target_document_id;

  insert into public.driver_document_review_events (
    document_id, driver_id, document_type, decision, note, reviewed_by
  ) values (
    target_document_id, driver_user_id, document_kind, decision, feedback, auth.uid()
  );

  if decision = 'approve' then
    select count(*), count(*) filter (
      where reviewed_at is null or rejection_reason is not null
    )
    into total_documents, outstanding_documents
    from public.driver_documents
    where user_id = driver_user_id and vehicle_id is null
      and document_type::text in ('id_document', 'drivers_licence', 'profile_photo');

    update public.profiles
    set driver_status = case
      when total_documents = 3 and outstanding_documents = 0
        then 'approved'::public.driver_status
      else 'pending'::public.driver_status
    end
    where id = driver_user_id and role = 'driver';
    notification_title := 'Driver document approved';
  else
    update public.profiles
    set driver_status = 'pending'
    where id = driver_user_id and role = 'driver';
    notification_title := case
      when decision = 'reject' then 'Driver document rejected'
      else 'Clearer driver document requested'
    end;
  end if;

  insert into public.notifications (user_id, notification_type, title, body)
  values (
    driver_user_id,
    'driver_verification',
    notification_title,
    case decision
      when 'approve' then 'Your ' || replace(document_kind, '_', ' ') || ' was approved.'
      when 'reject' then 'Your ' || replace(document_kind, '_', ' ')
        || ' was rejected: ' || feedback
        || ' Open Driver Dashboard > Documents to upload a corrected replacement.'
      else 'Please upload a clearer ' || replace(document_kind, '_', ' ')
        || ': ' || feedback
        || ' Open Driver Dashboard > Documents to replace the image. Your application remains under review.'
    end
  );

  select driver_status::text into final_status
  from public.profiles where id = driver_user_id;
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
declare
  driver_user_id uuid;
  target_vehicle_id uuid;
  document_kind text;
  feedback text := nullif(left(trim(coalesce(rejection_reason, '')), 500), '');
  notification_title text;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only administrators can review vehicle compliance documents.'
      using errcode = '42501';
  end if;
  if decision not in ('approve', 'reject', 'request_replacement') then
    raise exception 'Invalid document decision.' using errcode = '22023';
  end if;
  if decision in ('reject', 'request_replacement') and feedback is null then
    raise exception 'Add clear feedback before rejecting or requesting a replacement.'
      using errcode = '22023';
  end if;

  select user_id, vehicle_id, document_type::text
  into driver_user_id, target_vehicle_id, document_kind
  from public.driver_documents
  where id = target_document_id and vehicle_id is not null
  for update;
  if driver_user_id is null then
    raise exception 'Vehicle compliance document not found.' using errcode = 'P0002';
  end if;

  update public.driver_documents
  set reviewed_at = case when decision = 'request_replacement' then null else now() end,
      reviewed_by = case when decision = 'request_replacement' then null else auth.uid() end,
      rejection_reason = case when decision = 'reject' then feedback else null end,
      review_note = case when decision = 'request_replacement' then feedback else null end
  where id = target_document_id;

  insert into public.driver_document_review_events (
    document_id, driver_id, vehicle_id, document_type, decision, note, reviewed_by
  ) values (
    target_document_id, driver_user_id, target_vehicle_id, document_kind,
    decision, feedback, auth.uid()
  );

  if decision = 'approve' then
    update public.vehicles v
    set is_active = true, updated_at = now()
    where v.id = target_vehicle_id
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
          select count(distinct d.checklist_item)
          from public.driver_documents d
          where d.vehicle_id = v.id
            and d.document_type::text = 'roadworthy_certificate'
            and d.checklist_item in ('tyres', 'brakes', 'lights', 'seatbelts')
            and d.checked_at >= now() - interval '30 days'
            and d.reviewed_at is not null and d.rejection_reason is null
        ) = 4
      );
    notification_title := 'Vehicle document approved';
  else
    update public.vehicles
    set is_active = false, updated_at = now()
    where id = target_vehicle_id;
    notification_title := case
      when decision = 'reject' then 'Vehicle document rejected'
      else 'Clearer vehicle document requested'
    end;
  end if;

  insert into public.notifications (user_id, notification_type, title, body)
  values (
    driver_user_id,
    'driver_verification',
    notification_title,
    case decision
      when 'approve' then 'Your ' || replace(document_kind, '_', ' ') || ' was approved.'
      when 'reject' then 'Your ' || replace(document_kind, '_', ' ')
        || ' was rejected: ' || feedback
        || ' Open Driver Dashboard > Vehicles to upload a corrected replacement.'
      else 'Please upload a clearer ' || replace(document_kind, '_', ' ')
        || ': ' || feedback
        || ' Open Driver Dashboard > Vehicles to replace the image. Your driver application remains under review.'
    end
  );

  return decision;
end;
$$;

revoke all on function public.review_vehicle_compliance_document(uuid, text, text) from public, anon;
grant execute on function public.review_vehicle_compliance_document(uuid, text, text) to authenticated;

create or replace function public.require_vehicle_compliance_for_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_vehicle_id uuid;
  target_driver_id uuid;
  target_driver_status text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' then return new; end if;
  elsif new.status <> 'accepted' or old.status = 'accepted' then
    return new;
  end if;

  select r.vehicle_id, r.driver_id
  into target_vehicle_id, target_driver_id
  from public.rides r where r.id = new.ride_id;
  select p.driver_status::text into target_driver_status
  from public.profiles p where p.id = target_driver_id and p.role = 'driver';

  if target_driver_status is distinct from 'approved' then
    raise exception 'This driver does not have current approved identity documents.'
      using errcode = '23514';
  end if;
  if target_vehicle_id is null
    or not public.vehicle_compliance_is_current(target_vehicle_id)
  then
    raise exception 'This vehicle does not have current approved compliance documents.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function public.require_vehicle_compliance_for_acceptance() from public, anon, authenticated;
