-- Payment alerts, on top of the friend alerts:
--   - "Ana paid you", and "Ben got your payment" when Ben is the one who marks it.
--     Never to the person who marked it. The rest of the trip gets "updated".
--   - "Ana asks you to pay", from Settle up. Once a day per person and trip.
-- A tap on these opens Settle up. An amount is only in the text you write yourself.

-- The last time someone asked a friend to pay.
create table private.pay_asks (
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  asked_at timestamptz not null,
  primary key (trip_id, from_user_id, to_user_id)
);
alter table private.pay_asks enable row level security;


-- Shared parts --------------------------------------------------------------------

-- The phones of these people, as long as they are on the trip. Never your own.
create function private.friend_phones(on_trip uuid, who uuid[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_agg(p.token)
  from (
    select k.token
    from private.push_phones k
    join public.trip_members m on m.user_id = k.user_id and m.trip_id = on_trip
    where k.user_id = any (who)
      and k.user_id <> auth.uid()
      -- Not someone who was taken off the trip.
      and exists (
        select 1 from public.people f
        where f.trip_id = on_trip and f.user_id = k.user_id and f.deleted_at is null
      )
    limit 100
  ) p;
$$;

-- `tag`: a new message takes the place of the old one with the same tag.
create function private.send_push(phones jsonb, title text, body text, tag text, data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if phones is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_build_object(
      'to', phones,
      'title', title,
      'body', body,
      'channelId', 'friend-alerts',
      'priority', 'high',
      'tag', tag,
      'data', jsonb_build_object('type', 'trip-change') || data
    )
  );
end;
$$;

revoke execute on function private.friend_phones(uuid, uuid[]) from public;
revoke execute on function private.send_push(jsonb, text, text, text, jsonb) from public;


-- Changes -------------------------------------------------------------------------

drop function private.tell_friends(uuid, text);

-- `what` is 'updated', 'joined' or 'deleted'. `told` already got their own message.
create function private.tell_friends(on_trip uuid, what text, told uuid[] default '{}')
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

  perform private.send_push(
    phones,
    format('%s %s %s', left(coalesce(my_name, 'Someone'), 40), what, left(trip_title, 60)),
    case what when 'deleted' then 'The trip is gone for everyone.' else 'Tap to see it.' end,
    -- Who joined stays, also when an "updated" comes after it.
    case what when 'joined' then 'joined-' || on_trip || me else 'trip-' || on_trip end,
    case what when 'deleted' then '{}'::jsonb else jsonb_build_object('tripId', on_trip) end
  );
end;
$$;

-- Tells the two people of a payment. Returns them, so they get no "updated" too.
create function private.tell_payment(paid public.settlements)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  payer record;
  getter record;
  text_below text;
  tag text := 'paid-' || paid.from_person_id || paid.to_person_id;
  data jsonb := jsonb_build_object('tripId', paid.trip_id, 'screen', 'settle');
begin
  select p.user_id, left(p.display_name, 40) as name into payer
  from public.people p where p.id = paid.from_person_id and p.trip_id = paid.trip_id;
  select p.user_id, left(p.display_name, 40) as name into getter
  from public.people p where p.id = paid.to_person_id and p.trip_id = paid.trip_id;
  select format('%s. Tap to see it.', left(t.title, 60)) into text_below
  from public.trips t where t.id = paid.trip_id;

  perform private.send_push(
    private.friend_phones(paid.trip_id, array[getter.user_id]), payer.name || ' paid you', text_below, tag, data
  );
  perform private.send_push(
    private.friend_phones(paid.trip_id, array[payer.user_id]), getter.name || ' got your payment', text_below, tag, data
  );
  return array_remove(array[payer.user_id, getter.user_id], null);
end;
$$;

revoke execute on function private.tell_friends(uuid, text, uuid[]) from public;
revoke execute on function private.tell_payment(public.settlements) from public;

-- As before, plus the payments.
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


-- For the app -----------------------------------------------------------------------

-- Sends "Ana asks you to pay" with your own text. Returns what happened:
--   'sent'
--   'no_phone': they have no account here, or notifications are off
--   'too_soon': you already asked them less than a day ago
create function public.ask_to_pay(on_trip uuid, payer_id uuid, message text)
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

  perform private.send_push(
    phones,
    left(my_name, 40) || ' asks you to pay',
    coalesce(nullif(left(trim(message), 300), ''), 'Tap to see it.'),
    'ask-' || on_trip || me,
    jsonb_build_object('tripId', on_trip, 'screen', 'settle')
  );
  return 'sent';
end;
$$;

revoke execute on function public.ask_to_pay(uuid, uuid, text) from public, anon;
grant execute on function public.ask_to_pay(uuid, uuid, text) to authenticated;
