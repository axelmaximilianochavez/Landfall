-- Tests for "Send feedback": signed-in people can send, nobody can read it
-- through the API, and there is a limit. pgTAP, run with `pnpm supabase:test`.

begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');

-- As A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(
  public.send_feedback('  The map is slow. ', '1.0.0 (build 11)', 'Android 16, Pixel 9 Pro'),
  'sent', 'A can send a message'
);
select throws_ok($$ select public.send_feedback('  ', '1', 'x') $$, '23514', null, 'not an empty one');
select throws_ok($$ select public.send_feedback(repeat('a', 1001), '1', 'x') $$, '23514', null, 'not one that is too long');
select throws_ok('select * from private.feedback', '42501', null, 'the app cannot read the messages');

reset role;
select results_eq(
  'select user_id, email, message, app_version, phone from private.feedback',
  $$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid, 'a@example.com', 'The map is slow.',
     '1.0.0 (build 11)', 'Android 16, Pixel 9 Pro') $$,
  'it is saved with the email, the version and the phone'
);

-- The limit: 10 in a day, for each person.
insert into private.feedback (user_id, message)
  select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'again' from generate_series(1, 8);
set local role authenticated;
select is(public.send_feedback('number 10', '1', 'x'), 'sent', 'message 10 is sent');
select is(public.send_feedback('number 11', '1', 'x'), 'too_many', 'message 11 is not');
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is(public.send_feedback('Hello', '1', 'x'), 'sent', 'B has their own limit');

reset role;
update private.feedback set sent_at = now() - interval '25 hours';
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select is(public.send_feedback('Next day', '1', 'x'), 'sent', 'the next day A can send again');

set local role anon;
select throws_ok($$ select public.send_feedback('Hi', '1', 'x') $$, '42501', null, 'a signed-out phone cannot send');

reset role;
delete from auth.users where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is((select count(*)::int from private.feedback), 1, 'deleting an account deletes its messages');

select * from finish();
rollback;
