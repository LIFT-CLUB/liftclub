-- Save the mobile number given at sign-up in profiles_private.
--
-- 0001_auth_profiles.sql created the profiles_private row with only the id, so
-- the phone the sign-up form sends (as user metadata "phone") was dropped.
-- The app sends it already normalised to +27 and 9 digits. Anything else is
-- stored as null rather than failing the check constraint, because a failed
-- insert here would make the whole sign-up fail.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wants_driver boolean := coalesce(new.raw_user_meta_data ->> 'role', '') = 'driver';
  signup_phone text := new.raw_user_meta_data ->> 'phone';
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 80),
    case when wants_driver then 'driver'::public.user_role
         else 'rider'::public.user_role end
  );
  insert into public.profiles_private (id, phone)
  values (
    new.id,
    case when signup_phone ~ '^\+27[0-9]{9}$' then signup_phone end
  );
  return new;
end;
$$;

-- Fill in the phone for accounts created before this migration.
update public.profiles_private pp
set phone = u.raw_user_meta_data ->> 'phone'
from auth.users u
where pp.id = u.id
  and pp.phone is null
  and (u.raw_user_meta_data ->> 'phone') ~ '^\+27[0-9]{9}$';
