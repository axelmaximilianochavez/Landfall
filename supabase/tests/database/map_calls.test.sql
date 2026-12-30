-- Tests for the daily limit on Google Maps calls, for each person.
-- pgTAP, run with `pnpm supabase:test`.

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');

-- As A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.count_map_call(), 'ok', 'A can ask');
select is(public.count_map_call(), 'ok', 'and again');
select throws_ok('select * from private.map_calls', '42501', null, 'the app cannot read the numbers');
select throws_ok('delete from private.map_calls', '42501', null, 'or start again from zero');

reset role;
update private.map_calls set calls = 199;
set local role authenticated;
select is(public.count_map_call(), 'ok', 'call 200 is fine');
select is(public.count_map_call(), 'too_many', 'call 201 is not');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.count_map_call(), 'ok', 'B has their own limit');

reset role;
update private.map_calls set day = day - 1;
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.count_map_call(), 'ok', 'the next day A can ask again');

-- A phone can still have its old sign-in for an hour after Delete account.
reset role;
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select results_eq(
  'select user_id, calls from private.map_calls',
  $$ values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 1) $$,
  'deleting an account deletes its number, and old days go away'
);
set local role authenticated;
select throws_ok('select public.count_map_call()', '23503', null, 'a deleted account cannot ask');

set local role anon;
set local request.jwt.claims to '{"role": "anon"}';
select throws_ok('select public.count_map_call()', '42501', null, 'nor can a signed-out phone');

reset role;
select * from finish();
rollback;
