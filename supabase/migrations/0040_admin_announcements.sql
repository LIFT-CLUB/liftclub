create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 500),
  audience text not null default 'all' check (audience in ('all', 'rider', 'driver')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.announcements enable row level security;

drop policy if exists "App administrators can view announcements" on public.announcements;
create policy "App administrators can view announcements"
  on public.announcements for select
  to authenticated
  using (public.is_app_admin());

revoke all on public.announcements from anon;
grant select on public.announcements to authenticated;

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
    'announcement'
  ))
  not valid;

create index if not exists announcements_created_at_idx
  on public.announcements(created_at desc);

create or replace function public.send_admin_announcement(
  announcement_title text,
  announcement_body text,
  announcement_audience text default 'all'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  announcement_id uuid;
begin
  if auth.uid() is null or not public.is_app_admin() then
    raise exception 'Only administrators can publish announcements.'
      using errcode = '42501';
  end if;

  announcement_title := btrim(coalesce(announcement_title, ''));
  announcement_body := btrim(coalesce(announcement_body, ''));
  announcement_audience := lower(coalesce(announcement_audience, 'all'));

  if char_length(announcement_title) < 1 or char_length(announcement_title) > 100 then
    raise exception 'Announcement titles must contain 1 to 100 characters.';
  end if;
  if char_length(announcement_body) < 1 or char_length(announcement_body) > 500 then
    raise exception 'Announcement messages must contain 1 to 500 characters.';
  end if;
  if announcement_audience not in ('all', 'rider', 'driver') then
    raise exception 'Choose a valid announcement audience.';
  end if;

  insert into public.announcements (
    title,
    body,
    audience,
    created_by
  )
  values (
    announcement_title,
    announcement_body,
    announcement_audience,
    auth.uid()
  )
  returning id into announcement_id;

  insert into public.notifications (
    user_id,
    notification_type,
    title,
    body
  )
  select
    p.id,
    'announcement',
    announcement_title,
    announcement_body
  from public.profiles p
  where announcement_audience = 'all'
    or p.role::text = announcement_audience;

  return announcement_id;
end;
$$;

revoke all on function public.send_admin_announcement(text, text, text) from public;
grant execute on function public.send_admin_announcement(text, text, text) to authenticated;
