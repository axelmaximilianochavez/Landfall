-- Friends' messages in the language of the phone that gets them: English,
-- Japanese or Spanish, as picked in Settings.

alter table private.push_phones
  add column language text not null default 'en' check (language in ('en', 'ja', 'es'));


-- For the app -----------------------------------------------------------------------

-- As before, plus the language. An older app does not send one and gets English.
drop function public.save_push_phone(text);
create function public.save_push_phone(phone_token text, phone_language text default 'en')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to get alerts' using errcode = '42501';
  end if;

  insert into private.push_phones (token, user_id, language)
  values (phone_token, auth.uid(), phone_language)
  on conflict (token) do update
    set user_id = excluded.user_id, language = excluded.language, saved_at = now();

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

revoke execute on function public.save_push_phone(text, text) from public, anon;
grant execute on function public.save_push_phone(text, text) to authenticated;


-- The words ---------------------------------------------------------------------------

-- %1$s is a person, %2$s a trip.
create function private.say(lang text, what text, who text default '', trip text default '')
returns text
language sql
immutable
set search_path = ''
as $$
  select format(
    case lang
      when 'ja' then case what
        when 'updated' then '%1$sさんが「%2$s」を更新しました'
        when 'joined' then '%1$sさんが「%2$s」に参加しました'
        when 'deleted' then '%1$sさんが「%2$s」を削除しました'
        when 'paid_you' then '%1$sさんから支払いがありました'
        when 'got_payment' then '%1$sさんが支払いを受け取りました'
        when 'asks' then '%1$sさんから支払いのお願いです'
        when 'tap' then 'タップして確認'
        when 'tap_trip' then '「%2$s」 タップして確認'
        when 'gone' then 'この旅行は全員から削除されました。'
        when 'someone' then '誰か'
      end
      when 'es' then case what
        when 'updated' then '%1$s actualizó %2$s'
        when 'joined' then '%1$s se unió a %2$s'
        when 'deleted' then '%1$s eliminó %2$s'
        when 'paid_you' then '%1$s te pagó'
        when 'got_payment' then '%1$s recibió tu pago'
        when 'asks' then '%1$s te pide que le pagues'
        when 'tap' then 'Toca para verlo.'
        when 'tap_trip' then '%2$s. Toca para verlo.'
        when 'gone' then 'El viaje se eliminó para todos.'
        when 'someone' then 'Alguien'
      end
      else case what
        when 'updated' then '%1$s updated %2$s'
        when 'joined' then '%1$s joined %2$s'
        when 'deleted' then '%1$s deleted %2$s'
        when 'paid_you' then '%1$s paid you'
        when 'got_payment' then '%1$s got your payment'
        when 'asks' then '%1$s asks you to pay'
        when 'tap' then 'Tap to see it.'
        when 'tap_trip' then '%2$s. Tap to see it.'
        when 'gone' then 'The trip is gone for everyone.'
        when 'someone' then 'Someone'
      end
    end,
    who, trip
  );
$$;


-- Sending -----------------------------------------------------------------------------

-- As before, but per language: {"en": ["Expo…"], "ja": ["Expo…"]}. Null when there are none.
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
      join public.trip_members m on m.user_id = k.user_id and m.trip_id = on_trip
      where k.user_id = any (who)
        and k.user_id <> auth.uid()
        -- Not someone who was taken off the trip.
        and exists (
          select 1 from public.people f
          where f.trip_id = on_trip and f.user_id = k.user_id and f.deleted_at is null
        )
      limit 100
    ) p
    group by p.language
  ) g;
$$;

-- `what` is a word from private.say. `message` is the sender's own text, if any.
-- `tag`: a new message takes the place of the old one with the same tag.
drop function private.send_push(jsonb, text, text, text, jsonb);
create function private.send_push(
  phones jsonb, what text, who text, trip text, message text, tag text, data jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lang text;
  tokens jsonb;
begin
  for lang, tokens in select * from jsonb_each(phones) loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := jsonb_build_object(
        'to', tokens,
        'title', private.say(lang, what, left(coalesce(who, private.say(lang, 'someone')), 40), left(trip, 60)),
        'body', coalesce(message, case
          when what = 'deleted' then private.say(lang, 'gone')
          when what in ('paid_you', 'got_payment') then private.say(lang, 'tap_trip', trip => left(trip, 60))
          else private.say(lang, 'tap')
        end),
        'channelId', 'friend-alerts',
        'priority', 'high',
        'tag', tag,
        'data', jsonb_build_object('type', 'trip-change') || data
      )
    );
  end loop;
end;
$$;

revoke execute on function private.say(text, text, text, text) from public;
revoke execute on function private.send_push(jsonb, text, text, text, text, text, jsonb) from public;


-- The same messages as before, now through the words above -----------------------------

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
    phones, what, my_name, trip_title, null,
    -- Who joined stays, also when an "updated" comes after it.
    case what when 'joined' then 'joined-' || on_trip || me else 'trip-' || on_trip end,
    case what when 'deleted' then '{}'::jsonb else jsonb_build_object('tripId', on_trip) end
  );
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
    phones, 'asks', my_name, null, nullif(left(trim(message), 300), ''),
    'ask-' || on_trip || me,
    jsonb_build_object('tripId', on_trip, 'screen', 'settle')
  );
  return 'sent';
end;
$$;
