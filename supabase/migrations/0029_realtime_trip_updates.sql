create or replace function public.notify_accepted_riders_of_ride_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  notification_title text;
  notification_body text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  case new.status::text
    when 'in_progress' then
      notification_title := 'Your ride has started';
      notification_body := 'Your driver has started the trip. Open your booking to follow the shared live location.';
    else
      return new;
  end case;

  insert into public.notifications (
    user_id, notification_type, title, body, booking_id, ride_id
  )
  select
    rr.rider_id,
    'booking_update',
    notification_title,
    notification_body,
    rr.id,
    new.id
  from public.ride_requests rr
  where rr.ride_id = new.id
    and rr.status = 'accepted';

  return new;
end;
$$;

drop trigger if exists notify_accepted_riders_of_ride_status on public.rides;

create trigger notify_accepted_riders_of_ride_status
  after update of status on public.rides
  for each row
  when (old.status is distinct from new.status)
  execute function public.notify_accepted_riders_of_ride_status();

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['booking_messages', 'notifications', 'trip_locations']
    loop
      if to_regclass(format('public.%I', table_name)) is not null
        and not exists (
          select 1
          from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = table_name
        )
      then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;
