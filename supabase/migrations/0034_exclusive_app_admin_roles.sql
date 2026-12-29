alter table public.app_admins
  add column if not exists previous_role public.user_role;

update public.app_admins app_admin
set previous_role = profile.role
from public.profiles profile
where profile.id = app_admin.user_id
  and app_admin.previous_role is null;

update public.profiles profile
set role = 'admin'::public.user_role
from public.app_admins app_admin
where app_admin.user_id = profile.id
  and profile.role is distinct from 'admin'::public.user_role;

create or replace function public.promote_app_admin_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  prior_role public.user_role;
begin
  select role into prior_role
  from public.profiles
  where id = new.user_id
  for update;

  if not found then
    raise exception 'An app administrator must have a profile.'
      using errcode = '23503';
  end if;

  new.previous_role := coalesce(new.previous_role, prior_role);

  update public.profiles
  set role = 'admin'::public.user_role
  where id = new.user_id
    and role is distinct from 'admin'::public.user_role;

  return new;
end;
$$;

revoke all on function public.promote_app_admin_profile() from public, anon, authenticated;

drop trigger if exists promote_app_admin_profile on public.app_admins;
create trigger promote_app_admin_profile
  before insert on public.app_admins
  for each row execute function public.promote_app_admin_profile();

create or replace function public.restore_app_admin_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.previous_role is not null then
    update public.profiles
    set role = old.previous_role
    where id = old.user_id
      and role = 'admin'::public.user_role;
  end if;

  return old;
end;
$$;

revoke all on function public.restore_app_admin_profile_role() from public, anon, authenticated;

drop trigger if exists restore_app_admin_profile_role on public.app_admins;
create trigger restore_app_admin_profile_role
  after delete on public.app_admins
  for each row execute function public.restore_app_admin_profile_role();

create or replace function public.prevent_app_admin_role_conflict()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role <> 'admin'::public.user_role
    and exists (
      select 1
      from public.app_admins
      where user_id = new.id
    )
  then
    raise exception 'App administrators cannot use a rider or driver profile role.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_app_admin_role_conflict() from public, anon, authenticated;

drop trigger if exists prevent_app_admin_role_conflict on public.profiles;
create trigger prevent_app_admin_role_conflict
  before insert or update of role on public.profiles
  for each row execute function public.prevent_app_admin_role_conflict();
