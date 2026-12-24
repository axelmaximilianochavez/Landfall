-- Friends hear about every change, not one in 5 minutes.
--
-- Joining used to start the 5 minutes too, so what a friend changed right
-- after joining was never told to the person who created the event.

create or replace function private.tell_friends(on_trip uuid, what text, told uuid[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  phones jsonb;
  my_name text;
  trip_title text;
begin
  phones := private.friend_phones(on_trip, array(
    select m.user_id from public.trip_members m
    where m.trip_id = on_trip and m.user_id <> all (told)
  ));
  if phones is null then
    return;
  end if;

  -- One save is many rows, so changes within 10 seconds are one message.
  -- Joining does not count: the first change after it is news.
  if what <> 'joined' then
    insert into private.trip_notices as n (trip_id, user_id, sent_at)
    values (on_trip, me, now())
    on conflict (trip_id, user_id) do update set sent_at = excluded.sent_at
      where n.sent_at < now() - interval '10 seconds';
    if not found and what = 'updated' then
      return;
    end if;
  end if;

  select t.title into trip_title from public.trips t where t.id = on_trip;
  select p.display_name into my_name
  from public.people p
  where p.trip_id = on_trip and p.user_id = me
  order by p.deleted_at nulls first
  limit 1;

  perform private.send_push(
    phones, what, my_name, trip_title, null,
    -- Who joined and a new album stay, also when an "updated" comes after them.
    case what
      when 'joined' then 'joined-' || on_trip || me
      when 'album' then 'album-' || on_trip
      else 'trip-' || on_trip
    end,
    case what
      when 'deleted' then '{}'::jsonb
      when 'album' then jsonb_build_object('tripId', on_trip, 'screen', 'details')
      else jsonb_build_object('tripId', on_trip)
    end
  );
end;
$$;


create or replace function private.on_shared_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  what text := 'updated';
  on_trip uuid;
  told uuid[] := '{}';
  -- Not news when only these change.
  quiet text[] := array['updated_at', 'server_updated_at'];
begin
  -- The server's own changes, not a person's.
  if auth.uid() is null then
    return null;
  end if;
  -- A photo that finished uploading: friends heard when it was added.
  if tg_table_name = 'photos' and tg_op = 'UPDATE' then
    -- Its own "if": only photos and expenses have this column.
    if old.storage_path is null then
      quiet := quiet || 'storage_path'::text;
    end if;
  end if;
  -- Nothing really changed: a locked plan undid it.
  if tg_op = 'INSERT' then
    if new.deleted_at is not null then
      return null;
    end if;
  elsif to_jsonb(new) - quiet = to_jsonb(old) - quiet then
    return null;
  end if;

  if tg_table_name = 'trips' then
    on_trip := new.id;
    if new.deleted_at is not null then
      if old.deleted_at is not null then
        return null;
      end if;
      what := 'deleted';
    end if;
  elsif tg_table_name = 'people' then
    on_trip := new.trip_id;
    if new.user_id = auth.uid() and old.user_id is null then
      what := 'joined';
    elsif tg_op = 'UPDATE' and new.deleted_at is not distinct from old.deleted_at then
      -- A new name or picture changes your person on every trip. Not news.
      return null;
    end if;
  elsif tg_table_name = 'item_people' then
    on_trip := private.item_trip(new.item_id);
  elsif tg_table_name = 'expense_shares' then
    on_trip := private.expense_trip(new.expense_id);
  else
    on_trip := new.trip_id;
  end if;

  -- What goes away with a deleted trip is not a second message.
  if what = 'updated' and exists (
    select 1 from public.trips t where t.id = on_trip and t.deleted_at is not null
  ) then
    return null;
  end if;

  if tg_table_name = 'settlements' then
    if tg_op = 'INSERT' and new.deleted_at is null then
      told := private.tell_payment(new);
    end if;
  end if;

  perform private.tell_friends(on_trip, what, told);
  return null;
exception when others then
  raise warning 'friend alert not sent: %', sqlerrm;
  return null;
end;
$$;
