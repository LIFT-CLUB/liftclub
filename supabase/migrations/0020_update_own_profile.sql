create or replace function public.update_own_profile(
  new_full_name text,
  new_phone text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  cleaned_name text := trim(new_full_name);
begin
  if current_user_id is null then
    raise exception 'Sign in to update your profile.' using errcode = '42501';
  end if;

  if cleaned_name is null or char_length(cleaned_name) not between 1 and 80 then
    raise exception 'Enter a name between 1 and 80 characters.' using errcode = '22023';
  end if;

  if new_phone is null or new_phone !~ '^\+27[6-8][0-9]{8}$' then
    raise exception 'Enter a valid South African mobile number.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles where id = current_user_id
  ) then
    raise exception 'Account profile not found.' using errcode = 'P0002';
  end if;

  update public.profiles
  set full_name = cleaned_name
  where id = current_user_id;

  insert into public.profiles_private (id, phone)
  values (current_user_id, new_phone)
  on conflict (id) do update
  set phone = excluded.phone;
end;
$$;

revoke all on function public.update_own_profile(text, text) from public, anon;
grant execute on function public.update_own_profile(text, text) to authenticated;
