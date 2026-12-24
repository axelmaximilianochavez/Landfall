-- The inbox: a list in the app of what friends did in your events, like
-- "Ana added an expense: Taxi". Saved also when notifications are off, and
-- kept for 30 days.
--
-- It keeps only who, what and when. Names of things are read from the events
-- when the list is opened, so there is no second copy of them.

create table private.inbox (
  id bigint generated always as identity primary key,
  -- Whose list this is.
  user_id uuid not null references auth.users (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  -- Who did it. Their lines go away with their account.
  by_user uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The words are in the app (lib/notices.ts).
  what text not null,
  -- The rows it is about, like the 3 expenses of "Ana added 3 expenses".
  things uuid[] not null default '{}',
  -- Only the text you write yourself to ask a friend to pay.
  message text,
  at timestamptz not null default now(),
  seen boolean not null default false
);
create index inbox_user_idx on private.inbox (user_id, at desc);
create index inbox_trip_idx on private.inbox (trip_id);
create index inbox_by_user_idx on private.inbox (by_user);
create index inbox_at_idx on private.inbox (at);
alter table private.inbox enable row level security;


-- Who hears about it --------------------------------------------------------------

-- Everyone else on the event, but not someone who was taken off it.
create function private.friends_on(on_trip uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(m.user_id), '{}')
  from public.trip_members m
  where m.trip_id = on_trip
    and m.user_id <> auth.uid()
    and exists (
      select 1 from public.people f
      where f.trip_id = on_trip and f.user_id = m.user_id and f.deleted_at is null
    );
$$;

-- As before, now with the rule above.
create or replace function private.friend_phones(on_trip uuid, who uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_object_agg(g.language, g.tokens)
  from (
    select p.language, jsonb_agg(p.token) as tokens
    from (
      select k.token, k.language
      from private.push_phones k
      where k.user_id = any (who) and k.user_id = any (private.friends_on(on_trip))
      limit 100
    ) p
    group by p.language
  ) g;
$$;


-- Saving ----------------------------------------------------------------------------

-- What a changed row means for the list. Null when it is not worth a line.
create function private.what_changed(
  in_table text, was jsonb, is_now jsonb, out what text, out thing uuid
)
language plpgsql
stable
set search_path = ''
as $$
declare
  op text := case
    when was is null then 'added'
    when is_now ->> 'deleted_at' is null then 'changed'
    when was ->> 'deleted_at' is null then 'deleted'
  end;
  same text[] := array['updated_at', 'server_updated_at'] || case in_table
    -- The app does these by itself: a new order, and the exchange rate.
    when 'items' then array['segment_id', 'sort_order']
    when 'expenses' then array['rate_to_base_micros']
    -- A new album has its own line.
    when 'trips' then case when is_now ->> 'album_url' is null then '{}' else array['album_url'] end
    else '{}'
  end;
begin
  if op is null or is_now - same = was - same then
    return;
  end if;
  thing := is_now ->> 'id';

  case in_table
    when 'expenses' then what := 'expense_' || op;
    when 'items' then what := 'plan_' || op;
    when 'photos' then what := 'photo_' || op;
    when 'segments' then what := 'stops_changed';
    when 'settlements' then what := case op when 'added' then 'payment_added' else 'payment_changed' end;
    when 'people' then what := case op when 'added' then 'person_added' else 'updated' end;
    -- Parts of something else.
    when 'expense_shares' then what := 'expense_changed'; thing := is_now ->> 'expense_id';
    when 'item_people' then what := 'plan_changed'; thing := is_now ->> 'item_id';
    when 'places' then
      select 'plan_changed', i.id into what, thing
      from public.items i
      where thing in (i.from_place_id, i.to_place_id) and i.deleted_at is null
        and i.trip_id = (is_now ->> 'trip_id')::uuid
      limit 1;
    else what := 'updated';
  end case;
end;
$$;

-- Adds a line to the lists of `who`, or of everyone else on the event.
-- More of the same within 10 minutes goes in the same line, until it is seen.
create function private.remember(
  on_trip uuid, what text, thing uuid default null, who uuid[] default null, message text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  friend uuid;
  same_line bigint;
begin
  foreach friend in array private.friends_on(on_trip) loop
    -- An empty name in `who` is nobody, not everybody.
    continue when not coalesce(friend = any (who), who is null);

    if thing is not null then
      -- They have a new line about this already, like the expense that was
      -- just added and now gets its shares.
      continue when exists (
        select 1 from private.inbox n
        where n.user_id = friend and n.trip_id = on_trip and n.by_user = auth.uid()
          and not n.seen and n.at > now() - interval '10 minutes'
          and thing = any (n.things)
          and (n.what = remember.what or remember.what like '%\_changed')
      );

      select n.id into same_line
      from private.inbox n
      where n.user_id = friend and n.trip_id = on_trip and n.by_user = auth.uid()
        and not n.seen and n.at > now() - interval '10 minutes'
        and n.what = remember.what and cardinality(n.things) < 50
      order by n.at desc
      limit 1;
      if found then
        update private.inbox n set things = n.things || thing, at = now() where n.id = same_line;
        continue;
      end if;
    end if;

    insert into private.inbox (user_id, trip_id, what, things, message)
    values (friend, on_trip, what, case when thing is null then '{}' else array[thing] end, message);
  end loop;
exception when others then
  -- The change and the notification matter more.
  raise warning 'not saved in the inbox: %', sqlerrm;
end;
$$;

revoke execute on function private.friends_on(uuid) from public;
revoke execute on function private.what_changed(text, jsonb, jsonb) from public;
revoke execute on function private.remember(uuid, text, uuid, uuid[], text) from public;


-- The same messages as before, now also in the inbox ----------------------------------

create or replace function private.on_new_album()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Not the server's own changes.
  if auth.uid() is not null then
    perform private.remember(new.id, 'album');
    perform private.tell_friends(new.id, 'album');
  end if;
  return null;
exception when others then
  raise warning 'album alert not sent: %', sqlerrm;
  return null;
end;
$$;

create or replace function private.tell_payment(paid public.settlements)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  payer record;
  getter record;
  trip_title text;
  tag text := 'paid-' || paid.from_person_id || paid.to_person_id;
  data jsonb := jsonb_build_object('tripId', paid.trip_id, 'screen', 'settle');
begin
  select p.user_id, p.display_name as name into payer
  from public.people p where p.id = paid.from_person_id and p.trip_id = paid.trip_id;
  select p.user_id, p.display_name as name into getter
  from public.people p where p.id = paid.to_person_id and p.trip_id = paid.trip_id;
  select t.title into trip_title from public.trips t where t.id = paid.trip_id;

  perform private.remember(paid.trip_id, 'paid_you', who => array[getter.user_id]);
  perform private.remember(paid.trip_id, 'got_payment', who => array[payer.user_id]);
  perform private.send_push(
    private.friend_phones(paid.trip_id, array[getter.user_id]), 'paid_you', payer.name, trip_title, null, tag, data
  );
  perform private.send_push(
    private.friend_phones(paid.trip_id, array[payer.user_id]), 'got_payment', getter.name, trip_title, null, tag, data
  );
  return array_remove(array[payer.user_id, getter.user_id], null);
end;
$$;

create or replace function public.ask_to_pay(on_trip uuid, payer_id uuid, message text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_name text;
  payer uuid;
  phones jsonb;
  my_text text := nullif(left(trim(message), 300), '');
begin
  select p.display_name into my_name
  from public.people p
  join public.trips t on t.id = p.trip_id and t.deleted_at is null
  where p.trip_id = on_trip and p.user_id = me and p.deleted_at is null
  limit 1;
  if my_name is null or not private.is_trip_member(on_trip) then
    raise exception 'You are not on this trip' using errcode = '42501';
  end if;

  select p.user_id into payer
  from public.people p
  where p.id = payer_id and p.trip_id = on_trip and p.deleted_at is null;
  phones := private.friend_phones(on_trip, array[payer]);
  if phones is null then
    return 'no_phone';
  end if;

  insert into private.pay_asks as a (trip_id, from_user_id, to_user_id, asked_at)
  values (on_trip, me, payer, now())
  on conflict (trip_id, from_user_id, to_user_id) do update set asked_at = excluded.asked_at
    where a.asked_at < now() - interval '1 day';
  if not found then
    return 'too_soon';
  end if;

  perform private.remember(on_trip, 'asks', who => array[payer], message => my_text);
  perform private.send_push(
    phones, 'asks', my_name, null, my_text,
    'ask-' || on_trip || me,
    jsonb_build_object('tripId', on_trip, 'screen', 'settle')
  );
  return 'sent';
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


-- For the app -----------------------------------------------------------------------

-- Your list, newest first. `event_id` is null when the event is deleted, and
-- `thing` is what a tap can open, when all of it is in one place.
create function public.my_inbox()
returns table (
  id bigint, at timestamptz, seen boolean, what text, who text, event text, event_id uuid,
  count integer, names text[], thing uuid, message text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to see your inbox' using errcode = '42501';
  end if;
  -- Every phone asks after each sync, so this also cleans up for the others.
  delete from private.inbox n where n.at < now() - interval '30 days';

  return query
  select n.id, n.at, n.seen, n.what, doer.name, t.title,
         case when t.deleted_at is null then t.id end,
         cardinality(n.things), about.names[1:3], about.thing, n.message
  from private.inbox n
  join public.trips t on t.id = n.trip_id
  left join lateral (
    select p.display_name as name from public.people p
    where p.trip_id = n.trip_id and p.user_id = n.by_user
    order by p.deleted_at nulls first
    limit 1
  ) doer on true
  left join lateral (
    select coalesce(array_agg(x.name order by array_position(n.things, x.id)) filter (where x.name <> ''), '{}') as names,
           case when count(distinct x.open) = 1 then (array_agg(distinct x.open) filter (where x.open is not null))[1] end as thing
    from (
      select e.id, e.description as name, case when e.deleted_at is null then e.id end as open
      from public.expenses e where e.id = any (n.things) and e.trip_id = n.trip_id
      union all
      select i.id, i.title, case when i.deleted_at is null then i.id end
      from public.items i where i.id = any (n.things) and i.trip_id = n.trip_id
      union all
      select h.id, h.title, case when h.deleted_at is null then h.item_id end
      from public.photos h where h.id = any (n.things) and h.trip_id = n.trip_id
      union all
      select f.id, f.display_name, null from public.people f
      where f.id = any (n.things) and f.trip_id = n.trip_id
      union all
      select s.id, s.name, null from public.segments s
      where s.id = any (n.things) and s.trip_id = n.trip_id
    ) x
  ) about on true
  where n.user_id = auth.uid()
    -- Not from an event you were taken off.
    and exists (
      select 1 from public.people f
      where f.trip_id = t.id and f.user_id = n.user_id and f.deleted_at is null
    )
  order by n.at desc, n.id desc
  limit 50;
end;
$$;

-- You saw your list up to here, or only the lines of one event.
create function public.see_inbox(up_to timestamptz, on_trip uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.inbox n set seen = true
  where n.user_id = auth.uid() and not n.seen and n.at <= up_to
    and (on_trip is null or n.trip_id = on_trip);
$$;

revoke execute on function public.my_inbox() from public, anon;
revoke execute on function public.see_inbox(timestamptz, uuid) from public, anon;
grant execute on function public.my_inbox() to authenticated;
grant execute on function public.see_inbox(timestamptz, uuid) to authenticated;
