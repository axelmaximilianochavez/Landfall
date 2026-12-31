-- Tests for how much one person can save in a day.
-- pgTAP, run with `pnpm supabase:test`.

begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');

-- A new table must not be forgotten.
select is_empty(
  $$ select g.table_name, g.privilege_type
     from information_schema.role_table_grants g
     where g.grantee = 'authenticated' and g.table_schema = 'public' and g.privilege_type in ('INSERT', 'UPDATE')
       and not exists (
         select 1 from information_schema.triggers t
         where t.event_object_schema = 'public' and t.event_object_table = g.table_name
           and t.event_manipulation = g.privilege_type and t.action_statement like '%private.count_saved()'
       ) $$,
  'every table a person can write to is counted'
);

-- As A.
set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';
select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Lisbon', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000) $$,
  'A makes an event'
);
select throws_ok('select * from private.saved_today', '42501', null, 'the app cannot read the number');
select throws_ok('delete from private.saved_today', '42501', null, 'or start again from zero');

reset role;
select results_eq(
  $$ select s.bytes, s.day from private.saved_today s $$,
  $$ select octet_length(t::text) + 250::bigint, current_date from public.trips t
     where t.id = '11111111-1111-4111-8111-111111111111' $$,
  'the text counts, and the space of the row'
);
create temp table before as select bytes from private.saved_today;
grant select on before to authenticated;

set local role authenticated;
select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at) values
       ('11111111-1111-4111-8111-111111111111', 'Lisbon 2', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2000),
       ('22222222-2222-4222-8222-222222222222', 'Porto', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2000)
     on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at $$,
  'an upload with a change and a new event'
);
reset role;
select is(
  (select s.bytes - b.bytes from private.saved_today s, before b),
  (select sum(octet_length(t::text) + 250) from public.trips t where t.updated_at = 2000)::bigint,
  'both are counted, once each'
);

-- One huge note, new or as a change.
set local role authenticated;
select throws_ok(
  $$ insert into public.items (id, trip_id, kind, title, notes) values (gen_random_uuid(),
       '11111111-1111-4111-8111-111111111111', 'activity', 'Big', repeat('x', 5000000)) $$,
  'P0001', 'Too much saved today. Try again tomorrow.', 'a 5 MB note is refused'
);
select throws_ok(
  $$ update public.trips set notes = repeat('x', 5000000), updated_at = 3000 $$,
  'P0001', null, 'also on an event that is there already'
);

-- Many empty rows.
select throws_ok(
  $$ insert into public.trips (id, title, owner_user_id)
     select gen_random_uuid(), '', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' from generate_series(1, 20000) $$,
  'P0001', null, '20,000 empty events are refused'
);
select is((select count(*)::int from public.trips), 2, 'and none of them is saved');

-- At the limit.
insert into public.trip_invites (token, trip_id, created_by) values
  ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
reset role;
update private.saved_today set bytes = 4999000;
set local role authenticated;
select lives_ok(
  $$ insert into public.items (id, trip_id, kind, title)
     values ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'activity', 'Tram') $$,
  'just under the limit is fine'
);
select throws_ok(
  $$ insert into public.items (id, trip_id, kind, title)
     select gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'activity', 'Tram' from generate_series(1, 2) $$,
  'P0001', null, 'over it is not'
);
select is((select count(*)::int from public.items), 1, 'what was there stays, and A can read it');

-- B joins through the server function, which counts too.
set local request.jwt.claims to
  '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated", "email": "b@example.com"}';
select throws_ok(
  $$ select public.join_trip('99999999-9999-4999-8999-999999999999', gen_random_uuid(), repeat('x', 5000000)) $$,
  'P0001', null, 'nobody can join with a huge name'
);
select lives_ok(
  $$ select public.join_trip('99999999-9999-4999-8999-999999999999', gen_random_uuid(), 'Bea') $$,
  'B joins with a normal one'
);
select lives_ok(
  $$ update public.items set title = 'Tram 28', updated_at = 9000000000000 $$,
  'and has their own limit, on the same event'
);
select is((select title from public.items), 'Tram 28', 'so the change is there');

-- The next day.
reset role;
update private.saved_today set day = day - 1 where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';
select lives_ok($$ update public.trips set title = 'Lisbon 3', updated_at = 4000 where title = 'Lisbon 2' $$, 'the next day A can save again');
reset role;
select ok(
  (select bytes < 1000 and day = current_date from private.saved_today where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'and starts from zero'
);

-- The server's own work is not a person's.
set local request.jwt.claims to '';
select lives_ok($$ update public.trips set notes = repeat('x', 5000000), updated_at = 5000 where title = 'Porto' $$, 'the server itself has no limit');
select is((select count(*)::int from private.saved_today), 2, 'and no number');

-- Delete account must work for someone at the limit.
update private.saved_today set bytes = 5000000 where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';
select throws_ok($$ update public.trips set title = 'Full', updated_at = 6000 $$, 'P0001', null, 'A is at the limit');
select lives_ok('select public.delete_my_account()', 'and can still delete the account');
reset role;
select is(
  (select count(*)::int from private.saved_today where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0, 'which deletes the number too'
);

select * from finish();
rollback;
