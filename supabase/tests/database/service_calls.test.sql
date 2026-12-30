-- Tests for the limit on calls to outside services, for each person.
-- pgTAP, run with `pnpm supabase:test`.

begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');

-- As A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.count_call('maps'), 'ok', 'A can ask for a map');
select is(public.count_call('flights'), 'ok', 'and for a flight');
select throws_ok($$ select public.count_call('other') $$, '22023', null, 'not for something else');
select throws_ok('select public.count_call(null)', '22023', null, 'or for nothing');
select throws_ok('select * from private.service_calls', '42501', null, 'the app cannot read the numbers');
select throws_ok('delete from private.service_calls', '42501', null, 'or start again from zero');

reset role;
update private.service_calls set calls = 199 where service = 'maps';
update private.service_calls set calls = 49 where service = 'flights';
set local role authenticated;
select results_eq(
  $$ select public.count_call(s) from unnest('{maps,maps,flights,flights}'::text[]) s $$,
  $$ values ('ok'), ('too_many'), ('ok'), ('too_many') $$,
  'map 200 and flight 50 are fine, the next ones are not'
);
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.count_call('flights'), 'ok', 'B has their own limit');

-- A map limit is for a day, a flight limit for a month.
reset role;
select results_eq(
  $$ select service, since from private.service_calls where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' order by 1 $$,
  $$ values ('flights', date_trunc('month', current_date)::date), ('maps', current_date) $$,
  'each has its own start'
);
update private.service_calls set since = since - 1 where service = 'maps';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.count_call('maps'), 'ok', 'the next day A can ask for maps again');
select is(public.count_call('flights'), 'too_many', 'but not yet for flights');
reset role;
update private.service_calls set since = since - interval '1 month' where service = 'flights';
set local role authenticated;
select is(public.count_call('flights'), 'ok', 'the next month they can');
reset role;
select results_eq(
  $$ select calls from private.service_calls where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' $$,
  'values (1), (1)', 'both start again from one'
);

-- A phone can still have its old sign-in for an hour after Delete account.
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is(
  (select count(*)::int from private.service_calls where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0, 'deleting an account deletes its numbers'
);
set local role authenticated;
select throws_ok($$ select public.count_call('maps') $$, '23503', null, 'a deleted account cannot ask');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok($$ select public.count_call('maps') $$, '42501', null, 'nor can a signed-out phone');

reset role;
select * from finish();
rollback;
