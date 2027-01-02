create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;
grant select on public.app_admins to authenticated;

drop policy if exists "App administrators can view their own grant"
  on public.app_admins;
create policy "App administrators can view their own grant"
  on public.app_admins for select
  using (user_id = auth.uid());

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.app_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

insert into public.app_admins (user_id, granted_by)
select id, id
from auth.users
where lower(email) = 'poomeigh503@gmail.com'
on conflict (user_id) do nothing;
