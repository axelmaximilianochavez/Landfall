-- Landfall's own sound for friends' messages. On Android the sound belongs to
-- the channel, so each phone says which channel its app has.

alter table private.push_phones
  add column channel text not null default 'friend-alerts' check (channel ~ '^[a-z-]{1,40}$');


-- For the app -----------------------------------------------------------------------

-- As before, plus the channel. An older app does not send one and gets the one it has.
drop function public.save_push_phone(text, text);
create function public.save_push_phone(
  phone_token text, phone_language text default 'en', phone_channel text default 'friend-alerts'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to get alerts' using errcode = '42501';
  end if;

  insert into private.push_phones (token, user_id, language, channel)
  values (phone_token, auth.uid(), phone_language, phone_channel)
  on conflict (token) do update
    set user_id = excluded.user_id, language = excluded.language,
        channel = excluded.channel, saved_at = now();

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

revoke execute on function public.save_push_phone(text, text, text) from public, anon;
grant execute on function public.save_push_phone(text, text, text) to authenticated;


-- Sending ---------------------------------------------------------------------------

-- As before, now one message per language and channel.
create or replace function private.send_push(
  phones jsonb, what text, who text, trip text, message text, tag text, data jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  lang text;
  on_channel text;
  tokens jsonb;
begin
  for lang, on_channel, tokens in
    select l.key, p.channel, jsonb_agg(p.token)
    from jsonb_each(phones) l
    join private.push_phones p on l.value ? p.token
    group by l.key, p.channel
  loop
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
        'channelId', on_channel,
        'priority', 'high',
        'tag', tag,
        'data', jsonb_build_object('type', 'trip-change') || data
      )
    );
  end loop;
end;
$$;
