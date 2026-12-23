-- Trips become events: a trip, a day plan, a hangout, or only expenses.
-- The table keeps its name. Existing trips keep everything on, and an older app
-- does not send these columns, so it changes nothing here.

alter table public.trips
  add column kind text not null default 'trip',
  add column has_timeline boolean not null default true,
  add column has_expenses boolean not null default true,
  add column has_photos boolean not null default true;

-- A photo can belong to the event itself: a hangout has no stay or place.
alter table public.photos alter column item_id drop not null;

-- As before, but it says "event".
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
        when 'gone' then 'このイベントは全員から削除されました。'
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
        when 'gone' then 'El evento se eliminó para todos.'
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
        when 'gone' then 'The event is gone for everyone.'
        when 'someone' then 'Someone'
      end
    end,
    who, trip
  );
$$;
