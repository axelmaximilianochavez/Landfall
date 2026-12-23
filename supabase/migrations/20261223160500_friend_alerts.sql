-- Friend alerts: "Ana updated Lisbon", on the phones of everyone else on the trip.
--
-- A change reaches the server when a phone syncs. A trigger then sends one small
-- message through Expo's push service (free). Rules:
--   - never to the person who made the change
--   - one per person and trip in 5 minutes, so a sync with 4 photos is one message
--   - only the names, never an amount or a picture
--   - a problem here never stops a sync

create extension if not exists pg_net with schema extensions;


-- Tables ------------------------------------------------------------------------
-- In `private`, so the API cannot read them.

-- Where to send: one row per phone that wants alerts.
create table private.push_phones (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  saved_at timestamptz not null default now()
);
create index push_phones_user_idx on private.push_phones (user_id);

-- The last time someone's changes to a trip were announced.
create table private.trip_notices (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sent_at timestamptz not null,
  primary key (trip_id, user_id)
);

alter table private.push_phones enable row level security;
alter table private.trip_notices enable row level security;


-- For the app -------------------------------------------------------------------

-- Turns alerts on for this phone. A phone belongs to whoever signed in last.
create function public.save_push_phone(phone_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to get alerts' using errcode = '42501';
  end if;

  insert into private.push_phones (token, user_id)
  values (phone_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, saved_at = now();

  -- Old phones drop off: only the 5 newest per person.
  delete from private.push_phones p
  where p.user_id = auth.uid()
    and p.token not in (
      select k.token from private.push_phones k
      where k.user_id = auth.uid()
      order by k.saved_at desc, (k.token = phone_token) desc
      limit 5
    );
end;
$$;

create function public.forget_push_phone(phone_token text)
returns void
language sql
security definer
set search_path = ''
as $$ delete from private.push_phones where token = phone_token and user_id = auth.uid() $$;

revoke execute on function public.save_push_phone(text) from public, anon;
revoke execute on function public.forget_push_phone(text) from public, anon;
grant execute on function public.save_push_phone(text) to authenticated;
grant execute on function public.forget_push_phone(text) to authenticated;


-- Sending -----------------------------------------------------------------------

-- `what` is 'updated', 'joined' or 'deleted'.
create function private.tell_friends(on_trip uuid, what text)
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
  select jsonb_agg(p.token) into phones
  from (
    select k.token
    from private.push_phones k
    join public.trip_members m on m.user_id = k.user_id and m.trip_id = on_trip
    where k.user_id <> me
      -- Not someone who was taken off the trip.
      and exists (
        select 1 from public.people f
        where f.trip_id = on_trip and f.user_id = k.user_id and f.deleted_at is null
      )
    limit 100
  ) p;
  if phones is null then
    return;
  end if;

  insert into private.trip_notices as n (trip_id, user_id, sent_at)
  values (on_trip, me, now())
  on conflict (trip_id, user_id) do update set sent_at = excluded.sent_at
    where n.sent_at < now() - interval '5 minutes';
  if not found and what = 'updated' then
    return;
  end if;

  select t.title into trip_title from public.trips t where t.id = on_trip;
  select p.display_name into my_name
  from public.people p
  where p.trip_id = on_trip and p.user_id = me
  order by p.deleted_at nulls first
  limit 1;

  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object(
      'to', phones,
      'title', format('%s %s %s', left(coalesce(my_name, 'Someone'), 40), what, left(trip_title, 60)),
      'body', case what when 'deleted' then 'The trip is gone for everyone.' else 'Tap to see it.' end,
      'channelId', 'friend-alerts',
      'priority', 'high',
      -- A new message about a trip takes the place of the old one.
      'tag', 'trip-' || on_trip,
      'data', jsonb_strip_nulls(jsonb_build_object(
        'type', 'trip-change',
        'tripId', case when what <> 'deleted' then on_trip end
      ))
    )
  );
end;
$$;
revoke execute on function private.tell_friends(uuid, text) from public;

create function private.on_shared_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  what text := 'updated';
  on_trip uuid;
begin
  -- The server's own changes, not a person's.
  if auth.uid() is null then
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

  perform private.tell_friends(on_trip, what);
  return null;
exception when others then
  raise warning 'friend alert not sent: %', sqlerrm;
  return null;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'trips', 'people', 'segments', 'places', 'items',
    'item_people', 'expenses', 'expense_shares', 'photos', 'settlements'
  ] loop
    execute format(
      'create trigger tell_friends after insert or update on public.%I
         for each row execute function private.on_shared_change()', t);
  end loop;
end;
$$;
