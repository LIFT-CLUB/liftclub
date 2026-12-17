alter table public.notifications
  drop constraint if exists notifications_notification_type_check;

alter table public.notifications
  add constraint notifications_notification_type_check
  check (notification_type in (
    'ride_request',
    'booking_update',
    'message',
    'safety_report',
    'driver_verification'
  ));

create or replace function public.notify_driver_verification_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  notification_title text;
  notification_body text;
begin
  if new.role <> 'driver' then
    return new;
  end if;

  case new.driver_status
    when 'pending' then
      notification_title := 'Driver documents submitted';
      notification_body := 'Your documents are waiting for administrator review.';
    when 'approved' then
      notification_title := 'Driver verification approved';
      notification_body := 'Your driver documents have been approved.';
    when 'rejected' then
      notification_title := 'Driver documents need attention';
      notification_body := 'Review your driver profile for document feedback and next steps.';
    else
      return new;
  end case;

  insert into public.notifications (user_id, notification_type, title, body)
  values (new.id, 'driver_verification', notification_title, notification_body);

  return new;
end;
$$;

create trigger notify_driver_verification_status_change
  after update of driver_status on public.profiles
  for each row
  when (old.driver_status is distinct from new.driver_status)
  execute function public.notify_driver_verification_status();
