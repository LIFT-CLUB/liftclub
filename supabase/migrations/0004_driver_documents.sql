create type public.document_type as enum ('id_document', 'drivers_licence', 'profile_photo');

create table public.driver_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_type public.document_type not null,
  file_path text not null,
  file_name text not null,
  file_size integer not null,
  mime_type text not null,
  uploaded_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  rejection_reason text,
  constraint valid_file_size check (file_size > 0 and file_size <= 5242880),
  constraint valid_mime_type check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf'))
);

create unique index driver_documents_unique on public.driver_documents (user_id, document_type);

create policy "Drivers can view their own documents"
  on public.driver_documents for select
  using (auth.uid() = user_id);

create policy "Drivers can upload their own documents"
  on public.driver_documents for insert
  with check (auth.uid() = user_id);

create policy "Drivers can delete unreviewed documents"
  on public.driver_documents for delete
  using (auth.uid() = user_id and reviewed_at is null);

create policy "Admins have full access"
  on public.driver_documents for all
  using (
    exists (
      select 1 from auth.users 
      where auth.users.id = auth.uid() 
      and raw_user_meta_data->>'role' = 'admin'
    )
  );

insert into storage.buckets (id, name, public)
values ('driver-documents', 'driver-documents', false)
on conflict (id) do nothing;

create policy "Drivers can upload to their folder"
  on storage.objects for insert
  with check (
    bucket_id = 'driver-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Drivers can view their own uploads"
  on storage.objects for select
  using (
    bucket_id = 'driver-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Admins can view all documents"
  on storage.objects for select
  using (
    bucket_id = 'driver-documents'
    and exists (
      select 1 from auth.users 
      where auth.users.id = auth.uid() 
      and raw_user_meta_data->>'role' = 'admin'
    )
  );

create or replace function public.update_driver_status_on_documents()
returns trigger
language plpgsql
security definer
as $$
declare
  doc_count integer;
  current_status text;
begin
  select driver_status into current_status
  from public.profiles
  where id = new.user_id;
  
  if current_status = 'not_submitted' then
    select count(distinct document_type) into doc_count
    from public.driver_documents
    where user_id = new.user_id;
    
    if doc_count >= 3 then
      update public.profiles
      set driver_status = 'pending'
      where id = new.user_id and driver_status = 'not_submitted';
    end if;
  end if;
  
  return new;
end;
$$;

create trigger after_document_upload
  after insert on public.driver_documents
  for each row
  execute function public.update_driver_status_on_documents();
