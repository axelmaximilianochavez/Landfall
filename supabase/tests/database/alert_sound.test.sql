-- Tests for the sound of friends' messages: each phone gets the channel its app has.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back, so no
-- message leaves the database.
--
-- Ana changes an event. Ben has a new phone and an old app on another one.

begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create view pg_temp.sent as select convert_from(body, 'utf8')::jsonb as message from net.http_request_queue;
-- The channels of the messages for one phone.
create function pg_temp.got(phone text) returns text language sql as $$
  select string_agg(message ->> 'channelId', ' | ')
  from pg_temp.sent where message -> 'to' ? format('ExponentPushToken[%s]', phone)
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');
insert into public.trips (id, title, owner_user_id, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'Lisbon', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000);
insert into public.trip_members (trip_id, user_id) values
  ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.people (id, trip_id, display_name, user_id, updated_at) values
  ('a1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000),
  ('b1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Ben', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1000);

set local role anon;
select throws_ok(
  $$ select public.save_push_phone('ExponentPushToken[x]', 'en', 'friends-landing') $$, '42501', null, 'not when signed out'
);
set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select lives_ok(
  $$ select public.save_push_phone(phone_token => 'ExponentPushToken[new]', phone_language => 'en', phone_channel => 'friends-landing') $$,
  'a phone says its channel'
);
select lives_ok(
  $$ select public.save_push_phone(phone_token => 'ExponentPushToken[old]', phone_language => 'en') $$,
  'an older app still works'
);
select throws_ok(
  $$ select public.save_push_phone('ExponentPushToken[new]', 'en', 'Not a channel"') $$, '23514', null, 'only a plain name'
);
select throws_ok(
  $$ select public.save_push_phone('ExponentPushToken[new]', 'en', null) $$, '23502', null, 'and never nothing'
);
select throws_ok($$ select channel from private.push_phones $$, '42501', null, 'nobody can read the phones');
select throws_ok(
  $$ select private.send_push('{}', 'updated', 'x', 'x', 'x', 'x', '{}') $$, '42501', null, 'nor send their own message'
);

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set notes = 'x', updated_at = 2000 where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(pg_temp.got('new'), 'friends-landing', 'the new app gets the new sound');
select is(pg_temp.got('old'), 'friend-alerts', 'the old app the channel it has');
select is((select count(*) from pg_temp.sent), 2::bigint, 'one message per channel');
delete from net.http_request_queue;

-- The old phone gets the update.
set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[old]', 'en', 'friends-landing');
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at, updated_at) values
  ('d1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 500, 'EUR', 1000, 1000);
reset role;
select is(pg_temp.got('old'), 'friends-landing', 'after its update, the new sound too');
select is((select count(*) from pg_temp.sent), 1::bigint, 'and both phones share one message again');

select * from finish();
rollback;
