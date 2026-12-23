-- Tests for the language of friends' messages: each phone gets its own.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back, so no
-- message leaves the database.
--
-- Ana, Ben (Japanese) and Cy (Spanish, and an old app without a language).

begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

create view pg_temp.sent as
  select id, convert_from(body, 'utf8')::jsonb as message from net.http_request_queue;
-- The title and text for one phone.
create function pg_temp.got(phone text) returns text language sql as $$
  select string_agg((message ->> 'title') || ' / ' || (message ->> 'body'), ' | ' order by id)
  from pg_temp.sent where message -> 'to' ? format('ExponentPushToken[%s]', phone)
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com');

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[ben]', 'en');
select lives_ok($$ select public.save_push_phone('ExponentPushToken[ben]', 'ja') $$, 'a phone can change its language');
select throws_ok(
  $$ select public.save_push_phone('ExponentPushToken[ben]', 'fr') $$, '23514', null, 'only the languages of the app'
);
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.save_push_phone('ExponentPushToken[cy]', 'es');
select lives_ok($$ select public.save_push_phone('ExponentPushToken[cy-old]') $$, 'an older app still works');
select throws_ok($$ select private.say('en', 'tap') $$, '42501', null, 'the words are not for the app');

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.trips (id, title) values ('11111111-1111-4111-8111-111111111111', 'Lisbon');
insert into public.people (id, trip_id, display_name, user_id) values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;
insert into public.trip_invites (token, trip_id, created_by, expires_at) values
  ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now() + interval '1 day');
set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.join_trip('99999999-9999-4999-8999-999999999999', '33333333-3333-4333-8333-333333333333', 'Ben');
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.join_trip('99999999-9999-4999-8999-999999999999', '44444444-4444-4444-8444-444444444444', 'Cy');
reset role;
select is(pg_temp.got('ben'), 'Cyさんが「Lisbon」に参加しました / タップして確認', 'joined, in Japanese');
delete from net.http_request_queue;

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set notes = 'x', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(pg_temp.got('ben'), 'Anaさんが「Lisbon」を更新しました / タップして確認', 'updated, in Japanese');
select is(pg_temp.got('cy'), 'Ana actualizó Lisbon / Toca para verlo.', 'the same change in Spanish');
select is(pg_temp.got('cy-old'), 'Ana updated Lisbon / Tap to see it.', 'no language: English');
delete from net.http_request_queue;

set local role authenticated;
update public.trips set album_url = 'https://photos.app.goo.gl/x', updated_at = updated_at + 1
  where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(pg_temp.got('ben'), 'Anaさんが「Lisbon」に写真アルバムを追加しました / タップして確認', 'an album, in Japanese');
select is(pg_temp.got('cy'), 'Ana agregó un álbum de fotos a Lisbon / Toca para verlo.', 'an album, in Spanish');
delete from net.http_request_queue;

-- Ana pays Cy, asks Ben with her own words, then deletes the trip.
set local role authenticated;
insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at) values
  ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111',
   '22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', 500, 'EUR', 1000);
reset role;
select is(pg_temp.got('cy'), 'Ana te pagó / Lisbon. Toca para verlo.', 'paid, in Spanish');
delete from net.http_request_queue;

set local role authenticated;
select public.ask_to_pay('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', '100% now, please');
reset role;
select is(
  pg_temp.got('ben'), 'Anaさんから支払いのお願いです / 100% now, please', 'her own text is not changed'
);
delete from net.http_request_queue;

set local role authenticated;
update public.trips set title = '50% off %s', deleted_at = 5, updated_at = updated_at + 1
  where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(pg_temp.got('cy'), 'Ana eliminó 50% off %s / El evento se eliminó para todos.', 'a % in a title is just text');
select is(
  pg_temp.got('ben'), 'Anaさんが「50% off %s」を削除しました / このイベントは全員から削除されました。', 'deleted, in Japanese'
);

select * from finish();
rollback;
