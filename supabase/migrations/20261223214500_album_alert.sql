-- A new photo album gets its own message, "Ana added a photo album to Lisbon",
-- also when Ana changed something else less than 5 minutes ago. A tap opens the
-- trip's details, where the album is.

-- As before, plus 'album'.
create or replace function private.say(lang text, what text, who text default '', trip text default '')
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
        when 'album' then '%1$sさんが「%2$s」に写真アルバムを追加しました'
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
        when 'album' then '%1$s agregó un álbum de fotos a %2$s'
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
        when 'album' then '%1$s added a photo album to %2$s'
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

-- As before, plus the album's own tag and page.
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

create function private.on_new_album()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Not the server's own changes.
  if auth.uid() is not null then
    perform private.tell_friends(new.id, 'album');
  end if;
  return null;
exception when others then
  raise warning 'album alert not sent: %', sqlerrm;
  return null;
end;
$$;

-- Triggers run by name: before tell_friends, which then sends no "updated" too.
create trigger tell_album after update on public.trips
  for each row
  when (new.album_url is not null and new.album_url is distinct from old.album_url and new.deleted_at is null)
  execute function private.on_new_album();
