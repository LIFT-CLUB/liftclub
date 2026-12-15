create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() = old.id
    and not public.is_admin()
    and coalesce(current_setting('app.allow_signup_role_assignment', true), 'off') <> 'on'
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

create or replace function public.set_initial_signup_role(requested_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_created_at timestamptz;
  current_role public.user_role;
begin
  if auth.uid() is null or requested_role is null or requested_role not in ('rider', 'driver') then
    raise exception 'Invalid account role.' using errcode = '22023';
  end if;

  select created_at into account_created_at
  from auth.users
  where id = auth.uid();

  if account_created_at is null or account_created_at < now() - interval '10 minutes' then
    raise exception 'Account role can only be selected during sign-up.'
      using errcode = '42501';
  end if;

  select role into current_role
  from public.profiles
  where id = auth.uid();

  if current_role = requested_role then
    return;
  end if;

  if current_role is distinct from 'rider' then
    raise exception 'Account role cannot be changed.' using errcode = '42501';
  end if;

  perform set_config('app.allow_signup_role_assignment', 'on', true);
  update public.profiles
  set role = requested_role
  where id = auth.uid()
    and role = 'rider'
    and driver_status = 'not_submitted';

  if not found then
    raise exception 'Could not set the account role.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.set_initial_signup_role(public.user_role) from public;
grant execute on function public.set_initial_signup_role(public.user_role) to authenticated;
