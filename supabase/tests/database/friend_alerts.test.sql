-- Tests for friend alerts: who gets one, how often, and what it says.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back, so no
-- message leaves the database.
--
-- A and B share a trip. C was taken off it. D is a stranger.

begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

-- What would be sent, oldest first.
create view pg_temp.sent as
  select id, convert_from(body, 'utf8')::jsonb as message from net.http_request_queue;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com'),
  ('dddddddd-0000-4ddd-8ddd-dddddddddddd', 'd@example.com');


-- Saving phones -----------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select lives_ok($$ select public.save_push_phone('ExponentPushToken[phone-a]') $$, 'A can turn alerts on');
select throws_ok($$ select public.save_push_phone('https://evil.example') $$, '23514', null, 'only an Expo address is saved');
select throws_ok($$ select * from private.push_phones $$, '42501', null, 'nobody can read the saved phones');
select throws_ok(
  $$ select private.tell_friends('11111111-1111-4111-8111-111111111111', 'updated') $$, '42501', null,
  'nobody can send a message by hand'
);
select pg_temp.act_as('dddddddd-0000-4ddd-8ddd-dddddddddddd');
select public.save_push_phone('ExponentPushToken[phone-d]');
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.save_push_phone('ExponentPushToken[phone-c]');
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[phone-b' || n || ']') from generate_series(1, 7) n;
reset role;
select is(
  (select count(*) from private.push_phones where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 5::bigint,
  'only the 5 newest phones of a person are kept'
);
delete from private.push_phones where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

set local role anon;
select throws_ok($$ select public.save_push_phone('ExponentPushToken[x]') $$, '42501', null, 'a signed-out phone cannot');


-- Joining -----------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.trips (id, title) values ('11111111-1111-4111-8111-111111111111', 'Lisbon');
insert into public.people (id, trip_id, display_name, user_id) values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;
select is((select count(*) from pg_temp.sent), 0::bigint, 'alone on a trip: no message');

insert into public.trip_invites (token, trip_id, created_by, expires_at) values
  ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now() + interval '1 day');
set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[phone-b]');
select public.join_trip('99999999-9999-4999-8999-999999999999', '33333333-3333-4333-8333-333333333333', 'Ben');
reset role;
select is((select message ->> 'title' from pg_temp.sent), 'Ben joined Lisbon', 'A hears that B joined');
select is((select message -> 'to' from pg_temp.sent), '["ExponentPushToken[phone-a]"]'::jsonb, 'only A, not B');

-- C joins, then is taken off the trip.
set local role authenticated;
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.join_trip('99999999-9999-4999-8999-999999999999', '44444444-4444-4444-8444-444444444444', 'Cy');
reset role;
update public.people set deleted_at = 1 where id = '44444444-4444-4444-8444-444444444444';
delete from net.http_request_queue;


-- One small message per update ----------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at)
select gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'Secret dinner', 98765, 'JPY',
       '22222222-2222-4222-8222-222222222222', 1000 from generate_series(1, 4);
insert into public.items (id, trip_id, kind, title) values
  ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111', 'activity', 'Tram 28');
insert into public.photos (id, trip_id, item_id, uri, taken_at) values
  (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555555', 'x', 1000);
reset role;
select is((select count(*) from pg_temp.sent), 1::bigint, '4 expenses, a place and a photo: one message');
select is((select message ->> 'title' from pg_temp.sent), 'Ana updated Lisbon', 'it says who and which trip');
select is(
  (select message -> 'to' from pg_temp.sent), '["ExponentPushToken[phone-b]"]'::jsonb,
  'only B: not A who made it, not C who was taken off, not D'
);
select ok(
  (select message::text !~ 'Secret|98765' from pg_temp.sent), 'no amount and no description'
);
select is(
  (select message -> 'data' ->> 'tripId' from pg_temp.sent), '11111111-1111-4111-8111-111111111111',
  'a tap can open the trip'
);

-- Quiet for 5 minutes, then news again.
update private.trip_notices set sent_at = now() - interval '6 minutes';
delete from net.http_request_queue;
set local role authenticated;
update public.trips set title = 'Lisbon 2027', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
update public.people set display_name = 'Ana C', updated_at = updated_at + 1 where id = '22222222-2222-4222-8222-222222222222';
reset role;
select is((select count(*) from pg_temp.sent), 1::bigint, 'after 5 minutes there is a message again');

update private.trip_notices set sent_at = now() - interval '6 minutes';
delete from net.http_request_queue;
set local role authenticated;
update public.people set display_name = 'Ana D', updated_at = updated_at + 1 where id = '22222222-2222-4222-8222-222222222222';
reset role;
select is((select count(*) from pg_temp.sent), 0::bigint, 'a new name is not news');


-- A new album is always told ----------------------------------------------------------

set local role authenticated;
update public.trips set notes = 'x', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
update public.trips set album_url = 'https://photos.app.goo.gl/one', updated_at = updated_at + 1
  where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(
  (select array_agg(message ->> 'title' order by id) from pg_temp.sent),
  array['Ana D updated Lisbon 2027', 'Ana D added a photo album to Lisbon 2027'],
  'an album right after another change gets its own message'
);
select is(
  (select message -> 'data' ->> 'screen' from pg_temp.sent where message ->> 'title' like '%album%'), 'details',
  'its tap opens the page with the album'
);

update private.trip_notices set sent_at = now() - interval '6 minutes';
delete from net.http_request_queue;
set local role authenticated;
update public.trips set album_url = 'https://photos.app.goo.gl/two', updated_at = updated_at + 1
  where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is((select count(*) from pg_temp.sent), 1::bigint, 'one message, not an "updated" too');

delete from net.http_request_queue;
set local role authenticated;
update public.trips set notes = 'y', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is((select count(*) from pg_temp.sent), 0::bigint, 'the same album again is not news');

update private.trip_notices set sent_at = now() - interval '6 minutes';
set local role authenticated;
update public.trips set album_url = null, updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(
  (select array_agg(message ->> 'title') from pg_temp.sent), array['Ana D updated Lisbon 2027'],
  'taking it away is a normal change'
);
delete from net.http_request_queue;


-- Turned off, broken, deleted -------------------------------------------------------

-- Sending fails: the change must still be saved.
alter table private.trip_notices rename to trip_notices_gone;
set local role authenticated;
select lives_ok(
  $$ update public.trips set notes = 'hi', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111' $$,
  'a problem with the alert does not stop a sync'
);
reset role;
alter table private.trip_notices_gone rename to trip_notices;

set local role authenticated;
update public.trips set deleted_at = 5, updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
reset role;
update private.trip_notices set sent_at = now() - interval '6 minutes';
set local role authenticated;
update public.expenses set deleted_at = 5, updated_at = updated_at + 1 where trip_id = '11111111-1111-4111-8111-111111111111';
reset role;
select is(
  (select array_agg(message ->> 'title') from pg_temp.sent), array['Ana D deleted Lisbon 2027'],
  'a deleted trip is one message, not one more for what was in it'
);
select ok((select not (message -> 'data' ? 'tripId') from pg_temp.sent), 'its tap only opens the app');

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.forget_push_phone('ExponentPushToken[phone-a]');
select public.forget_push_phone('ExponentPushToken[phone-b]');
reset role;
select is(
  (select array_agg(token order by token) from private.push_phones),
  array['ExponentPushToken[phone-a]', 'ExponentPushToken[phone-c]', 'ExponentPushToken[phone-d]'],
  'B can turn alerts off for their own phone only'
);

select * from finish();
rollback;
