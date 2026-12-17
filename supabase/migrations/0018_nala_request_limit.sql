create table public.nala_request_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);

create index nala_request_events_user_time_idx
  on public.nala_request_events (user_id, requested_at desc);

alter table public.nala_request_events enable row level security;
revoke all on public.nala_request_events from public, anon, authenticated;

create or replace function public.consume_nala_request()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_user_id uuid := auth.uid();
  recent_request_count integer;
begin
  if request_user_id is null then
    raise exception 'Sign in to use Nala AI.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(request_user_id::text, 0));

  delete from public.nala_request_events
  where user_id = request_user_id
    and requested_at < now() - interval '1 day';

  select count(*) into recent_request_count
  from public.nala_request_events
  where user_id = request_user_id
    and requested_at >= now() - interval '1 minute';

  if recent_request_count >= 10 then
    return false;
  end if;

  insert into public.nala_request_events (user_id) values (request_user_id);
  return true;
end;
$$;

revoke all on function public.consume_nala_request() from public, anon;
grant execute on function public.consume_nala_request() to authenticated;
