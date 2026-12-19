create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() = old.id
    and not public.is_admin()
    and (
      new.role is distinct from old.role
      or new.driver_status is distinct from old.driver_status
    )
  then
    raise exception 'Account role and driver status cannot be changed by the account owner.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger prevent_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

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
  select driver_status into current_status
  from public.profiles
  where id = new.user_id;

  if current_status in ('not_submitted', 'rejected') then
    select count(distinct document_type) into doc_count
    from public.driver_documents
    where user_id = new.user_id;

    if doc_count >= 3 then
      update public.profiles
      set driver_status = 'pending'
      where id = new.user_id and driver_status = current_status;
    end if;
  end if;
  return new;
end;
$$;

create policy "Admins can view profiles"
  on public.profiles for select
  using (public.is_admin());

alter table public.driver_documents enable row level security;

drop policy if exists "Admins have full access" on public.driver_documents;
create policy "Admins can view driver documents"
  on public.driver_documents for select
  using (public.is_admin());

drop policy if exists "Drivers can delete unreviewed documents" on public.driver_documents;
create policy "Drivers can delete unreviewed or rejected documents"
  on public.driver_documents for delete
  using (
    auth.uid() = user_id
    and (reviewed_at is null or rejection_reason is not null)
  );

drop policy if exists "Admins can view all documents" on storage.objects;
create policy "Admins can view driver document uploads"
  on storage.objects for select
  using (
    bucket_id = 'driver-documents'
    and public.is_admin()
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
  for update;

  if driver_user_id is null then
    raise exception 'Driver document not found.' using errcode = 'P0002';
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
    where user_id = driver_user_id;

    select count(*) into outstanding_documents
    from public.driver_documents
    where user_id = driver_user_id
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

revoke all on function public.review_driver_document(uuid, text, text) from public;
grant execute on function public.review_driver_document(uuid, text, text) to authenticated;
