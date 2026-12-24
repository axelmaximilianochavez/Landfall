-- Tests for payment alerts: "Ana paid you" and "Ana asks you to pay".
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back, so no
-- message leaves the database.
--
-- A (Ana), B (Ben) and C (Cy) share a trip. Dee is only a typed name.
-- E is a stranger.

begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- What would be sent: "phone: title", in order of phone.
create view pg_temp.sent as
  select t.phone || ': ' || (m.message ->> 'title') as line, m.message
  from (select convert_from(body, 'utf8')::jsonb as message from net.http_request_queue) m,
       jsonb_array_elements_text(m.message -> 'to') as t (phone);
create function pg_temp.lines() returns text[] language sql as $$
  select array_agg(replace(replace(line, 'ExponentPushToken[', ''), ']', '') order by line) from pg_temp.sent
$$;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;
create function pg_temp.pay(payer text, getter text) returns void language sql as $$
  insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at)
  values (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', payer::uuid, getter::uuid, 98765, 'JPY', 1000)
$$;
grant execute on function pg_temp.pay(text, text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@example.com');
insert into private.push_phones (token, user_id) values
  ('ExponentPushToken[a]', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('ExponentPushToken[b]', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  ('ExponentPushToken[c]', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  ('ExponentPushToken[e]', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into public.trips (id, title) values ('11111111-1111-4111-8111-111111111111', 'Lisbon');
insert into public.people (id, trip_id, display_name, user_id) values
  ('aaaaaaaa-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('dddddddd-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Dee', null);
insert into public.trip_invites (token, trip_id) values
  ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111');
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.join_trip('99999999-9999-4999-8999-999999999999', 'bbbbbbbb-0000-4000-8000-000000000000', 'Ben');
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select public.join_trip('99999999-9999-4999-8999-999999999999', 'cccccccc-0000-4000-8000-000000000000', 'Cy');
reset role;
select is(
  pg_temp.lines(), array['a: Ben joined Lisbon', 'a: Cy joined Lisbon', 'b: Cy joined Lisbon'],
  'everyone hears who joined'
);
select is(
  (select count(distinct message ->> 'tag') from pg_temp.sent), 2::bigint,
  'two people joining are two messages on the phone'
);
delete from net.http_request_queue;
delete from private.trip_notices;


-- Paid --------------------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select pg_temp.pay('aaaaaaaa-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000');
reset role;
select is(
  pg_temp.lines(), array['b: Ana paid you', 'c: Ana updated Lisbon'],
  'Ana marks it: Ben hears he was paid, Cy only that something changed'
);
select ok((select bool_and(message::text !~ '98765') from pg_temp.sent), 'no amount');
select is(
  (select message -> 'data' from pg_temp.sent where line ~ 'paid you'),
  '{"type": "trip-change", "tripId": "11111111-1111-4111-8111-111111111111", "screen": "settle"}'::jsonb,
  'a tap can open Settle up'
);
delete from net.http_request_queue;

-- Right after another change: "paid you" does not wait 10 seconds.
set local role authenticated;
select pg_temp.pay('aaaaaaaa-0000-4000-8000-000000000000', 'cccccccc-0000-4000-8000-000000000000');
reset role;
select is(pg_temp.lines(), array['c: Ana paid you'], 'a payment is told at once');
delete from net.http_request_queue;

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select pg_temp.pay('aaaaaaaa-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000');
reset role;
select ok(pg_temp.lines() @> array['a: Ben got your payment'], 'Ben marks it: Ana hears he got it');
select ok(not pg_temp.lines()::text ~ 'b:', 'and Ben hears nothing');
delete from net.http_request_queue;

set local role authenticated;
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select pg_temp.pay('dddddddd-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000');
reset role;
select is(
  pg_temp.lines(), array['a: Cy updated Lisbon', 'b: Dee paid you'],
  'someone else marks it, for a person with no account'
);
delete from net.http_request_queue;

-- Undo is a normal change.
delete from private.trip_notices;
set local role authenticated;
update public.settlements set deleted_at = 5, updated_at = updated_at + 1
where from_person_id = 'dddddddd-0000-4000-8000-000000000000';
reset role;
select is(
  pg_temp.lines(), array['a: Cy updated Lisbon', 'b: Cy updated Lisbon'], 'an undone payment is not "paid you" again'
);
delete from net.http_request_queue;


-- Asking ------------------------------------------------------------------------------

create function pg_temp.ask(payer text) returns text language sql as $$
  select public.ask_to_pay('11111111-1111-4111-8111-111111111111', payer::uuid, ' Hi, you owe me ¥500. ')
$$;
grant execute on function pg_temp.ask(text) to authenticated, anon;

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select is(pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000'), 'sent', 'Ben can ask Ana');
select is(pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000'), 'too_soon', 'but not twice in a day');
select is(pg_temp.ask('dddddddd-0000-4000-8000-000000000000'), 'no_phone', 'a typed name has no phone');
select is(pg_temp.ask('bbbbbbbb-0000-4000-8000-000000000000'), 'no_phone', 'you cannot ask yourself');
reset role;
select is(pg_temp.lines(), array['a: Ben asks you to pay'], 'only Ana gets it, once');
select is((select message ->> 'body' from pg_temp.sent), 'Hi, you owe me ¥500.', 'with the text Ben wrote');

update private.pay_asks set asked_at = now() - interval '25 hours';
set local role authenticated;
select is(pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000'), 'sent', 'the next day Ben can ask again');

select pg_temp.act_as('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
select throws_ok(
  $$ select pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000') $$, '42501', null, 'a stranger cannot ask'
);
reset role;
update public.people set deleted_at = 1 where id = 'cccccccc-0000-4000-8000-000000000000';
set local role authenticated;
select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select throws_ok(
  $$ select pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000') $$, '42501', null,
  'someone taken off the trip cannot ask'
);
reset role;
set local role anon;
select throws_ok(
  $$ select pg_temp.ask('aaaaaaaa-0000-4000-8000-000000000000') $$, '42501', null, 'a signed-out phone cannot ask'
);
reset role;

select * from finish();
rollback;
