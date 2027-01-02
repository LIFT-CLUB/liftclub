-- Admin function to set user role
-- This function allows admins to change a user's role

create or replace function public.admin_set_user_role(
  target_user_id uuid,
  new_role public.user_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Verify the caller is an admin
  if auth.uid() is null or not public.is_app_admin() then
    raise exception 'Only administrators can change user roles.' using errcode = '42501';
  end if;

  -- Prevent changing own role (admins can't demote themselves)
  if target_user_id = auth.uid() then
    raise exception 'You cannot change your own role.' using errcode = '42501';
  end if;

  -- Update the user's role
  update public.profiles
  set role = new_role,
      updated_at = now()
  where id = target_user_id;

  if not found then
    raise exception 'User not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_user_role(uuid, public.user_role) from public;
grant execute on function public.admin_set_user_role(uuid, public.user_role) to authenticated;

-- Add index for faster user queries
create index if not exists profiles_created_at_idx on public.profiles (created_at desc);

notify pgrst, 'reload schema';
