create type public.user_role as enum ('rider', 'driver', 'admin');

create type public.driver_status as enum ('not_submitted', 'pending', 'approved', 'rejected', 'suspended');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.user_role not null default 'rider',
  driver_status public.driver_status default 'not_submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles_private (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text unique,
  constraint valid_phone check (phone ~ '^\+27[0-9]{9}$')
);

create index profiles_role_idx on public.profiles (role);
create index profiles_driver_status_idx on public.profiles (driver_status);

alter table public.profiles enable row level security;
alter table public.profiles_private enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can view their own private data"
  on public.profiles_private for select
  using (auth.uid() = id);

create policy "Users can update their own private data"
  on public.profiles_private for update
  using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case 
      when (new.raw_user_meta_data ->> 'role') = 'driver' then 'driver'::public.user_role
      else 'rider'::public.user_role
    end
  );
  insert into public.profiles_private (id)
  values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
