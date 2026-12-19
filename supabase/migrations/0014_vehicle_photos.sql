alter table public.vehicles
  add column vehicle_photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-photos',
  'vehicle-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Drivers upload their own vehicle photos"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Drivers view their own vehicle photos"
  on storage.objects for select
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Admins view vehicle photos"
  on storage.objects for select
  using (
    bucket_id = 'vehicle-photos'
    and public.is_admin()
  );

create policy "Drivers update their own vehicle photos"
  on storage.objects for update
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Drivers delete their own vehicle photos"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
