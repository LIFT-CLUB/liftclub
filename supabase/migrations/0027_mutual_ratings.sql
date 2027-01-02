alter table public.rides
  add column if not exists completed_at timestamptz;

update public.rides
set completed_at = updated_at
where status = 'completed' and completed_at is null;

create or replace function public.set_ride_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'completed' and old.status is distinct from new.status then
    new.completed_at := coalesce(new.completed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists set_ride_completed_at on public.rides;
create trigger set_ride_completed_at
  before update on public.rides
  for each row execute function public.set_ride_completed_at();

alter table public.driver_ratings
  add column if not exists tags text[] not null default '{}';

alter table public.driver_ratings
  drop constraint if exists driver_ratings_valid_tags,
  add constraint driver_ratings_valid_tags check (
    tags <@ array['on_time', 'no_show', 'safe_driving', 'rude']::text[]
    and cardinality(tags) <= 4
  );

create table if not exists public.rider_ratings (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references public.profiles(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  ride_id uuid not null references public.rides(id) on delete cascade,
  booking_id uuid not null references public.ride_requests(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  review text check (char_length(review) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (booking_id),
  constraint rider_ratings_valid_tags check (
    tags <@ array['on_time', 'no_show', 'safe_driving', 'rude']::text[]
    and cardinality(tags) <= 4
  )
);

create index if not exists rider_ratings_rider_id_idx on public.rider_ratings(rider_id);
create index if not exists rider_ratings_driver_id_idx on public.rider_ratings(driver_id);
alter table public.rider_ratings enable row level security;
grant select, insert, update on public.rider_ratings to authenticated;
grant select on public.rider_ratings to anon;

create or replace function public.is_ride_rating_revealed(booking_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ride_requests rr
    join public.rides r on r.id = rr.ride_id
    where rr.id = booking_uuid
      and r.status = 'completed'
      and r.completed_at is not null
      and (
        r.completed_at <= now() - interval '48 hours'
        or (
          exists (
            select 1 from public.driver_ratings dr
            where dr.booking_id = rr.id
          )
          and exists (
            select 1 from public.rider_ratings ur
            where ur.booking_id = rr.id
          )
        )
      )
  );
$$;

revoke all on function public.is_ride_rating_revealed(uuid) from public;
grant execute on function public.is_ride_rating_revealed(uuid) to anon, authenticated;

create or replace function public.validate_mutual_ride_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_rider_id uuid;
  booking_ride_id uuid;
  ride_driver_id uuid;
  request_status text;
  ride_status text;
begin
  select rr.rider_id, rr.ride_id, rr.status::text, r.driver_id, r.status::text
  into booking_rider_id, booking_ride_id, request_status, ride_driver_id, ride_status
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = new.booking_id;

  if not found or request_status <> 'completed' or ride_status <> 'completed' then
    raise exception 'Ratings can only be submitted for completed bookings.'
      using errcode = '22023';
  end if;
  if new.ride_id <> booking_ride_id then
    raise exception 'This rating does not match the booking.'
      using errcode = '22023';
  end if;

  if tg_table_name = 'driver_ratings' then
    if auth.uid() <> new.rider_id
      or new.rider_id <> booking_rider_id
      or new.driver_id <> ride_driver_id
    then
      raise exception 'Only the booked rider can rate this ride’s driver.'
        using errcode = '42501';
    end if;
  else
    if auth.uid() <> new.driver_id
      or new.driver_id <> ride_driver_id
      or new.rider_id <> booking_rider_id
      or 'safe_driving' = any(new.tags)
    then
      raise exception 'Only the ride’s driver can rate this rider with supported tags.'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'UPDATE' and public.is_ride_rating_revealed(new.booking_id) then
    raise exception 'Ratings cannot be changed after they are revealed.'
      using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists validate_driver_rating on public.driver_ratings;
create trigger validate_driver_rating
  before insert or update on public.driver_ratings
  for each row execute function public.validate_mutual_ride_rating();
drop trigger if exists validate_rider_rating on public.rider_ratings;
create trigger validate_rider_rating
  before insert or update on public.rider_ratings
  for each row execute function public.validate_mutual_ride_rating();

drop policy if exists "Anyone can view ratings" on public.driver_ratings;
drop policy if exists "Riders can update their own ratings" on public.driver_ratings;
create policy "Rating authors and revealed ratings are visible" on public.driver_ratings
  for select using (
    auth.uid() = rider_id
    or public.is_ride_rating_revealed(booking_id)
  );
create policy "Riders can update unrevealed ratings" on public.driver_ratings
  for update using (
    auth.uid() = rider_id
    and not public.is_ride_rating_revealed(booking_id)
  )
  with check (
    auth.uid() = rider_id
    and not public.is_ride_rating_revealed(booking_id)
  );

drop policy if exists "Riders can insert their own ratings" on public.driver_ratings;
create policy "Riders can insert their own ratings" on public.driver_ratings
  for insert with check (auth.uid() = rider_id);

create policy "Rating authors and revealed ratings are visible" on public.rider_ratings
  for select using (
    auth.uid() = driver_id
    or public.is_ride_rating_revealed(booking_id)
  );
create policy "Drivers can insert their own rider ratings" on public.rider_ratings
  for insert with check (auth.uid() = driver_id);
create policy "Drivers can update unrevealed rider ratings" on public.rider_ratings
  for update using (
    auth.uid() = driver_id
    and not public.is_ride_rating_revealed(booking_id)
  )
  with check (
    auth.uid() = driver_id
    and not public.is_ride_rating_revealed(booking_id)
  );

drop policy if exists "Anyone can view responses" on public.rating_responses;
create policy "Visible driver ratings have visible responses" on public.rating_responses
  for select using (
    exists (
      select 1 from public.driver_ratings dr
      where dr.id = rating_id
        and public.is_ride_rating_revealed(dr.booking_id)
    )
  );

create or replace function public.get_driver_rating(driver_uuid uuid)
returns table (
  average_rating numeric,
  total_reviews bigint,
  rating_distribution jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with visible_ratings as (
    select dr.rating
    from public.driver_ratings dr
    where dr.driver_id = driver_uuid
      and public.is_ride_rating_revealed(dr.booking_id)
  ),
  global_average as (
    select coalesce(avg(dr.rating)::numeric, 3.5) as score
    from public.driver_ratings dr
    where public.is_ride_rating_revealed(dr.booking_id)
  ),
  target_summary as (
    select avg(rating) as average, count(*) as total
    from visible_ratings
  ),
  distribution as (
    select coalesce(jsonb_object_agg(rating, total), '{}'::jsonb) as values
    from (
      select rating, count(*) as total
      from visible_ratings
      group by rating
    ) ratings_by_star
  )
  select
    round(((coalesce(t.average, g.score) * t.total + g.score * 5) / (t.total + 5))::numeric, 1),
    t.total,
    d.values
  from target_summary t
  cross join global_average g
  cross join distribution d
  ;
$$;

create or replace function public.get_rider_rating(rider_uuid uuid)
returns table (
  average_rating numeric,
  total_reviews bigint,
  rating_distribution jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with visible_ratings as (
    select ur.rating
    from public.rider_ratings ur
    where ur.rider_id = rider_uuid
      and public.is_ride_rating_revealed(ur.booking_id)
  ),
  global_average as (
    select coalesce(avg(ur.rating)::numeric, 3.5) as score
    from public.rider_ratings ur
    where public.is_ride_rating_revealed(ur.booking_id)
  ),
  target_summary as (
    select avg(rating) as average, count(*) as total
    from visible_ratings
  ),
  distribution as (
    select coalesce(jsonb_object_agg(rating, total), '{}'::jsonb) as values
    from (
      select rating, count(*) as total
      from visible_ratings
      group by rating
    ) ratings_by_star
  )
  select
    round(((coalesce(t.average, g.score) * t.total + g.score * 5) / (t.total + 5))::numeric, 1),
    t.total,
    d.values
  from target_summary t
  cross join global_average g
  cross join distribution d
  ;
$$;

revoke all on function public.get_driver_rating(uuid) from public;
revoke all on function public.get_rider_rating(uuid) from public;
grant execute on function public.get_driver_rating(uuid) to anon, authenticated;
grant execute on function public.get_rider_rating(uuid) to anon, authenticated;

alter table public.profiles
  add column if not exists rider_rating_summary jsonb not null default '{"average": 3.5, "count": 0}'::jsonb;

create or replace function public.refresh_mutual_rating_summaries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_booking_id uuid;
  target_driver_id uuid;
  target_rider_id uuid;
  driver_average numeric;
  driver_total bigint;
  rider_average numeric;
  rider_total bigint;
begin
  target_booking_id := case when tg_op = 'DELETE' then old.booking_id else new.booking_id end;

  select r.driver_id, rr.rider_id
  into target_driver_id, target_rider_id
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = target_booking_id;
  if not found then
    return coalesce(new, old);
  end if;

  select average_rating, total_reviews
  into driver_average, driver_total
  from public.get_driver_rating(target_driver_id);
  select average_rating, total_reviews
  into rider_average, rider_total
  from public.get_rider_rating(target_rider_id);

  update public.profiles
  set rating_summary = jsonb_build_object(
        'average', coalesce(driver_average, 3.5),
        'count', coalesce(driver_total, 0)
      )
  where id = target_driver_id;
  update public.profiles
  set rider_rating_summary = jsonb_build_object(
        'average', coalesce(rider_average, 3.5),
        'count', coalesce(rider_total, 0)
      )
  where id = target_rider_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trigger_update_driver_rating_summary on public.driver_ratings;
create trigger trigger_update_driver_rating_summary
  after insert or update or delete on public.driver_ratings
  for each row execute function public.refresh_mutual_rating_summaries();
drop trigger if exists refresh_rider_rating_summaries on public.rider_ratings;
create trigger refresh_rider_rating_summaries
  after insert or update or delete on public.rider_ratings
  for each row execute function public.refresh_mutual_rating_summaries();

drop trigger if exists handle_rider_ratings_updated_at on public.rider_ratings;
create trigger handle_rider_ratings_updated_at
  before update on public.rider_ratings
  for each row execute function public.handle_updated_at();

revoke all on function public.set_ride_completed_at() from public, anon, authenticated;
revoke all on function public.validate_mutual_ride_rating() from public, anon, authenticated;
revoke all on function public.refresh_mutual_rating_summaries() from public, anon, authenticated;
