create table public.trusted_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  phone text not null check (phone ~ '^\+27[0-9]{9}$'),
  created_at timestamptz not null default now(),
  unique (user_id, phone)
);

create index trusted_contacts_user_id_idx on public.trusted_contacts (user_id);

alter table public.trusted_contacts enable row level security;

create policy "Users can view their own trusted contacts"
  on public.trusted_contacts for select
  using (auth.uid() = user_id);

create policy "Users can add their own trusted contacts"
  on public.trusted_contacts for insert
  with check (auth.uid() = user_id);

create policy "Users can remove their own trusted contacts"
  on public.trusted_contacts for delete
  using (auth.uid() = user_id);
