-- The person who created a trip can lock its plan: flights, stays, places,
-- destinations, the album and the trip itself. Nobody can change those until
-- it is unlocked, not even them. Expenses, payments, photos and joining stay open.
--
-- The app hides the buttons. This stops an older app version, and a phone that
-- does not know about the lock yet: the change is undone on that phone too.
-- A change made before the lock but sent after it still counts.

alter table public.trips add column locked_at bigint;

create function private.guard_trip_lock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  kept public.trips;
begin
  -- The server itself (no signed-in user) may do anything.
  if auth.uid() is null then
    return new;
  end if;

  if auth.uid() <> old.owner_user_id and new.locked_at is distinct from old.locked_at then
    new.locked_at := old.locked_at;
    -- Newer than that phone's copy, so its next sync puts the trip right.
    new.updated_at := new.updated_at + 1;
  end if;

  -- Still locked: only the lock itself and a delete go through.
  if new.locked_at is not null and new.updated_at > old.locked_at then
    kept := old;
    kept.locked_at := new.locked_at;
    kept.deleted_at := new.deleted_at;
    kept.server_updated_at := new.server_updated_at;
    if (to_jsonb(new) - 'updated_at') <> (to_jsonb(kept) - 'updated_at') then
      kept.updated_at := new.updated_at + 1;
      return kept;
    end if;
  end if;
  return new;
end;
$$;

-- Triggers go in name order: after sync_row and trip_delete.
create trigger trip_lock before update on public.trips
  for each row execute function private.guard_trip_lock();


create function private.guard_locked_plan()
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
  field text;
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

  was := to_jsonb(old) - array['updated_at', 'server_updated_at'];
  now_is := to_jsonb(new) - array['updated_at', 'server_updated_at'];
  -- Refresh on a flight still works: a new gate is not a change of plan.
  foreach field in array array[
    'departureTerminal', 'arrivalTerminal', 'gate', 'liveStatus',
    'revisedDeparture', 'revisedArrival', 'durationMinutes', 'lookedUpAt'
  ] loop
    was := was #- array['details', field];
    now_is := now_is #- array['details', field];
  end loop;
  if now_is = was then
    return new;
  end if;

  old.updated_at := new.updated_at + 1;
  old.server_updated_at := new.server_updated_at;
  return old;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['segments', 'places', 'items', 'item_people'] loop
    execute format(
      'create trigger trip_lock before insert or update on public.%I
         for each row execute function private.guard_locked_plan()', t);
  end loop;
end;
$$;


-- As before, but a change that the lock undid is not news.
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
begin
  -- The server's own changes, not a person's.
  if auth.uid() is null then
    return null;
  end if;
  -- Nothing really changed: a locked plan undid it.
  if tg_op = 'INSERT' then
    if new.deleted_at is not null then
      return null;
    end if;
  elsif to_jsonb(new) - array['updated_at', 'server_updated_at']
      = to_jsonb(old) - array['updated_at', 'server_updated_at'] then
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
