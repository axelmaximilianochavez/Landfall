-- Tests for friend alerts: who gets one, how often, and what it says.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back, so no
-- message leaves the database.
--
-- A and B share a trip. C was taken off it. D is a stranger.

begin;
create extension if not exists pgtap with schema extensions;
select plan(59);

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

-- Right after joining, B adds an expense: A, who created the trip, hears it.
delete from net.http_request_queue;
set local role authenticated;
insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at) values
  (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'Taxi', 500, 'JPY', '33333333-3333-4333-8333-333333333333', 1000);
reset role;
select is(
  (select array_agg((message ->> 'title') || ' ' || (message -> 'to' ->> 0)) from pg_temp.sent),
  array['Ben updated Lisbon ExponentPushToken[phone-a]'],
  'the creator hears the first change of someone who just joined'
);

-- C joins, then is taken off the trip.
set local role authenticated;
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.join_trip('99999999-9999-4999-8999-999999999999', '44444444-4444-4444-8444-444444444444', 'Cy');
reset role;
update public.people set deleted_at = 1 where id = '44444444-4444-4444-8444-444444444444';
delete from net.http_request_queue;


-- Every kind of change is told ------------------------------------------------------

-- An error in the trigger is only a warning, so try each table on its own.
-- Runs `change` as B, and gives who heard it.
create function pg_temp.heard(change text) returns text language plpgsql as $$
begin
  update private.trip_notices set sent_at = now() - interval '11 seconds';
  delete from net.http_request_queue;
  perform pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  perform set_config('role', 'authenticated', true);
  execute change;
  perform set_config('role', 'none', true);
  return (select string_agg(message -> 'to' ->> 0, ', ') from pg_temp.sent);
end;
$$;

create table pg_temp.rows (step int, name text, columns text, vals text);
insert into pg_temp.rows values
  (1, 'segments', 'trip_id, name', $$'11111111-1111-4111-8111-111111111111', 'Alfama'$$),
  (2, 'places', 'trip_id, name', $$'11111111-1111-4111-8111-111111111111', 'Cafe'$$),
  (3, 'items', 'trip_id, kind, title', $$'11111111-1111-4111-8111-111111111111', 'activity', 'Walk'$$),
  (4, 'item_people', 'item_id, person_id', $$'77777777-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333'$$),
  (5, 'expenses', 'trip_id, description, amount_minor, currency, paid_by_person_id, spent_at',
      $$'11111111-1111-4111-8111-111111111111', 'Tea', 300, 'JPY', '33333333-3333-4333-8333-333333333333', 1000$$),
  (6, 'expense_shares', 'expense_id, person_id, share_amount_minor',
      $$'77777777-0000-4000-8000-000000000005', '33333333-3333-4333-8333-333333333333', 300$$),
  (7, 'photos', 'trip_id, item_id, uri, taken_at',
      $$'11111111-1111-4111-8111-111111111111', '77777777-0000-4000-8000-000000000003', 'x', 1000$$),
  (8, 'settlements', 'trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at',
      $$'11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 100, 'JPY', 1000$$),
  (9, 'people', 'trip_id, display_name', $$'11111111-1111-4111-8111-111111111111', 'Dee'$$);

select is(
  pg_temp.heard(format('insert into public.%I (id, %s) values (%L, %s)', name, columns,
    '77777777-0000-4000-8000-00000000000' || step, vals)),
  'ExponentPushToken[phone-a]', 'the creator hears: added in ' || name
) from pg_temp.rows order by step;
select is(
  pg_temp.heard(format('update public.%I set %s, updated_at = updated_at + 1 where id = %L', name, change,
    '77777777-0000-4000-8000-00000000000' || step)),
  'ExponentPushToken[phone-a]', 'the creator hears: edited in ' || name
) from pg_temp.rows join (values
  ('segments', $$name = 'Belem'$$), ('places', $$name = 'Bar'$$), ('items', $$title = 'Run'$$),
  ('expenses', 'amount_minor = 400'), ('expense_shares', 'share_amount_minor = 400'), ('settlements', 'amount_minor = 200')
) edits(name, change) using (name) order by step;
-- Children first, as a deleted parent may hide them.
select is(
  pg_temp.heard(format('update public.%I set deleted_at = 5, updated_at = updated_at + 1 where id = %L', name,
    '77777777-0000-4000-8000-00000000000' || step)),
  'ExponentPushToken[phone-a]', 'the creator hears: deleted in ' || name
) from pg_temp.rows order by step desc;
delete from net.http_request_queue;


-- Refresh on a flight is only for the one who pressed it ----------------------------

insert into public.items (id, trip_id, kind, title, details) values
  ('77777777-0000-4000-8000-000000000010', '11111111-1111-4111-8111-111111111111', 'flight', 'TP 1',
   '{"kind": "flight", "seat": "1A", "gate": "10", "lookedUpAt": "2027-01-01T08:00:00Z"}');
create function pg_temp.heard_flight(news jsonb, new_title text default 'TP 1') returns text language sql as $$
  select pg_temp.heard(format(
    'update public.items set details = details || %L, title = %L, updated_at = updated_at + 1 where kind = %L',
    news, new_title, 'flight'))
$$;
select is(
  pg_temp.heard_flight('{"gate": "22", "liveStatus": "Expected", "departureTerminal": "1", "arrivalTerminal": "2",
    "revisedDeparture": "09:10", "revisedArrival": "11:10", "durationMinutes": 120, "lookedUpAt": "2027-01-01T09:00:00Z"}'),
  null, 'a refresh tells nobody'
);
select is(
  (select details ->> 'gate' from public.items where kind = 'flight'), '22', 'but the new gate is saved for everyone'
);
select is(pg_temp.heard_flight('{"gate": "30"}'), 'ExponentPushToken[phone-a]', 'a gate typed by hand is told');
select is(
  pg_temp.heard_flight('{"seat": "2B", "lookedUpAt": "2027-01-01T10:00:00Z"}'),
  'ExponentPushToken[phone-a]', 'and so is a new seat that comes with a refresh'
);
select is(
  pg_temp.heard_flight('{"lookedUpAt": "2027-01-01T11:00:00Z"}', 'TP 2'),
  'ExponentPushToken[phone-a]', 'and another flight number'
);
delete from public.items where kind = 'flight';


-- An exchange rate the app fills in later is not a person's change ------------------

insert into public.expenses (id, trip_id, description, amount_minor, currency, rate_to_base_micros, paid_by_person_id, spent_at)
select ('77777777-0000-4000-8000-00000000002' || n)::uuid, '11111111-1111-4111-8111-111111111111', 'Tea', 300, 'EUR', 0,
       '33333333-3333-4333-8333-333333333333', 1000 from generate_series(1, 2) n;
select is(
  pg_temp.heard($$ update public.expenses set rate_to_base_micros = 165000000, updated_at = updated_at + 1
    where id = '77777777-0000-4000-8000-000000000021' $$),
  null, 'a rate that arrives later tells nobody'
);
select is(
  pg_temp.heard($$ update public.expenses set rate_to_base_micros = 165000000, amount_minor = 400, updated_at = updated_at + 1
    where id = '77777777-0000-4000-8000-000000000022' $$),
  'ExponentPushToken[phone-a]', 'a new amount that comes with it is told'
);
delete from public.expenses where id::text like '77777777-0000-4000-8000-00000000002%';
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

-- A photo that finished uploading is not a second message.
update private.trip_notices set sent_at = now() - interval '11 seconds';
delete from net.http_request_queue;
set local role authenticated;
update public.photos set storage_path = '11111111-1111-4111-8111-111111111111/x.jpg', updated_at = updated_at + 1;
reset role;
select is((select count(*) from pg_temp.sent), 0::bigint, 'a finished upload is not news');

-- Quiet for 10 seconds, then news again.
update private.trip_notices set sent_at = now() - interval '9 seconds';
set local role authenticated;
update public.trips set notes = 'soon', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
reset role;
select is((select count(*) from pg_temp.sent), 0::bigint, 'changes within 10 seconds are one message');
update private.trip_notices set sent_at = now() - interval '11 seconds';
delete from net.http_request_queue;
set local role authenticated;
update public.trips set title = 'Lisbon 2027', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111';
update public.people set display_name = 'Ana C', updated_at = updated_at + 1 where id = '22222222-2222-4222-8222-222222222222';
reset role;
select is((select count(*) from pg_temp.sent), 1::bigint, 'after 10 seconds there is a message again');

update private.trip_notices set sent_at = now() - interval '11 seconds';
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

update private.trip_notices set sent_at = now() - interval '11 seconds';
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

update private.trip_notices set sent_at = now() - interval '11 seconds';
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
update private.trip_notices set sent_at = now() - interval '11 seconds';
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
