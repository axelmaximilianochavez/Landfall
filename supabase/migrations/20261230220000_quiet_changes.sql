-- Two changes told everyone, but are not news: Refresh on a flight, and an
-- exchange rate the app fills in later. Friends still get them, quietly.

-- An item without what Refresh fills in. Same list as REFRESHED in src/lib/flight.ts.
create function private.without_refresh(item jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case jsonb_typeof(item -> 'details')
    when 'object' then jsonb_set(item, '{details}', (item -> 'details') - array[
      'departureTerminal', 'arrivalTerminal', 'gate', 'liveStatus',
      'revisedDeparture', 'revisedArrival', 'durationMinutes', 'lookedUpAt'
    ])
    else item
  end
$$;
revoke execute on function private.without_refresh(jsonb) from public;


-- As before, with the list from above.
create or replace function private.guard_locked_plan()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  on_trip uuid;
  locked bigint;
  known boolean;
  was jsonb;
  now_is jsonb;
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_table_name = 'item_people' then
    on_trip := private.item_trip(new.item_id);
  else
    on_trip := new.trip_id;
  end if;
  select t.locked_at into locked from public.trips t where t.id = on_trip;
  if locked is null or new.updated_at <= locked then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- A row the server already has comes here first, then again as an update.
    execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name)
      into known using new.id;
    if not known then
      -- Saved as deleted, so it goes away on the phone that added it.
      new.deleted_at := new.updated_at;
      new.updated_at := new.updated_at + 1;
    end if;
    return new;
  end if;

  -- Refresh on a flight still works: a new gate is not a change of plan.
  was := private.without_refresh(to_jsonb(old)) - array['updated_at', 'server_updated_at'];
  now_is := private.without_refresh(to_jsonb(new)) - array['updated_at', 'server_updated_at'];
  if now_is = was then
    return new;
  end if;

  old.updated_at := new.updated_at + 1;
  old.server_updated_at := new.server_updated_at;
  return old;
end;
$$;


-- As before, but these two are not news.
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
  line record;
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
  -- Saved offline without a rate (0): the app fills it in when anyone opens the event.
  if tg_table_name = 'expenses' and tg_op = 'UPDATE' then
    if old.rate_to_base_micros = 0 then
      quiet := quiet || 'rate_to_base_micros'::text;
    end if;
  end if;
  -- Refresh on a flight is only for the one who pressed it. A gate typed by
  -- hand is news: it does not change lookedUpAt.
  if tg_table_name = 'items' and tg_op = 'UPDATE' then
    if new.details -> 'lookedUpAt' is distinct from old.details -> 'lookedUpAt'
      and private.without_refresh(to_jsonb(new)) - quiet = private.without_refresh(to_jsonb(old)) - quiet then
      return null;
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

  -- The inbox says more than the notification: which thing it was.
  if what = 'updated' then
    select * into line from private.what_changed(
      tg_table_name, case when tg_op = 'UPDATE' then to_jsonb(old) end, to_jsonb(new)
    );
    if line.what is not null then
      perform private.remember(on_trip, line.what, line.thing, array(
        select f from unnest(private.friends_on(on_trip)) f where f <> all (told)
      ));
    end if;
  else
    perform private.remember(on_trip, what);
  end if;

  perform private.tell_friends(on_trip, what, told);
  return null;
exception when others then
  raise warning 'friend alert not sent: %', sqlerrm;
  return null;
end;
$$;
