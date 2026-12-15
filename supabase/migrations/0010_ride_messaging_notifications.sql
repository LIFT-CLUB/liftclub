create or replace function public.is_booking_participant(target_booking_id uuid)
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
    where rr.id = target_booking_id
      and (rr.rider_id = auth.uid() or r.driver_id = auth.uid())
  );
$$;

revoke all on function public.is_booking_participant(uuid) from public;
grant execute on function public.is_booking_participant(uuid) to authenticated;

create table public.booking_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.ride_requests(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index booking_messages_booking_created_idx
  on public.booking_messages (booking_id, created_at);

alter table public.booking_messages enable row level security;
grant select, insert on public.booking_messages to authenticated;

create policy "Booking participants can read messages"
  on public.booking_messages for select
  using (public.is_booking_participant(booking_id));

create policy "Booking participants can send messages as themselves"
  on public.booking_messages for insert
  with check (
    sender_id = auth.uid()
    and public.is_booking_participant(booking_id)
  );

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null check (
    notification_type in ('ride_request', 'booking_update', 'message', 'safety_report')
  ),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 240),
  booking_id uuid references public.ride_requests(id) on delete set null,
  ride_id uuid references public.rides(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke insert, delete on public.notifications from authenticated;
revoke update on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy "Users can read their own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can mark their own notifications read"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.notify_driver_of_new_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ride_driver_id uuid;
begin
  select r.driver_id into ride_driver_id
  from public.rides r
  where r.id = new.ride_id;

  if ride_driver_id is not null then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      ride_driver_id, 'ride_request', 'New ride request',
      'A customer requested a seat on your ride.', new.id, new.ride_id
    );
  end if;
  return new;
end;
$$;

create trigger notify_driver_of_new_request
  after insert on public.ride_requests
  for each row execute function public.notify_driver_of_new_request();

create or replace function public.notify_booking_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ride_driver_id uuid;
  status_title text;
  status_body text;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  select r.driver_id into ride_driver_id
  from public.rides r
  where r.id = new.ride_id;

  status_title := 'Booking updated';
  status_body := 'Your booking status is now ' || new.status::text || '.';
  insert into public.notifications (
    user_id, notification_type, title, body, booking_id, ride_id
  ) values (
    new.rider_id, 'booking_update', status_title, status_body, new.id, new.ride_id
  );

  if new.status = 'cancelled' and ride_driver_id is not null then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      ride_driver_id, 'booking_update', 'Booking cancelled',
      'A customer cancelled a booking on your ride.', new.id, new.ride_id
    );
  end if;
  return new;
end;
$$;

create trigger notify_booking_status_change
  after update of status on public.ride_requests
  for each row execute function public.notify_booking_status_change();

create or replace function public.notify_booking_message_recipient()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  booking_rider_id uuid;
  ride_driver_id uuid;
  recipient_id uuid;
begin
  select rr.rider_id, r.driver_id
    into booking_rider_id, ride_driver_id
  from public.ride_requests rr
  join public.rides r on r.id = rr.ride_id
  where rr.id = new.booking_id;

  if new.sender_id = booking_rider_id then
    recipient_id := ride_driver_id;
  else
    recipient_id := booking_rider_id;
  end if;

  if recipient_id is not null and recipient_id <> new.sender_id then
    insert into public.notifications (
      user_id, notification_type, title, body, booking_id, ride_id
    ) values (
      recipient_id, 'message', 'New ride message',
      'You have a new message about your booking.', new.booking_id,
      (select ride_id from public.ride_requests where id = new.booking_id)
    );
  end if;
  return new;
end;
$$;

create trigger notify_booking_message_recipient
  after insert on public.booking_messages
  for each row execute function public.notify_booking_message_recipient();
