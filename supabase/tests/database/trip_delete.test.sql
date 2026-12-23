-- Tests for deleting a trip: only the person who created it can.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- A owns the trip. B is a member.

begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');
insert into public.trips (id, title, owner_user_id, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'Nagano', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000);
insert into public.trip_members (trip_id, user_id) values
  ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');


-- As B, a member --------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';

-- The way sync uploads it.
select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, deleted_at, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Nagano', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2000, 2000)
     on conflict (id) do update set deleted_at = excluded.deleted_at, updated_at = excluded.updated_at $$,
  'a delete from B is not an error, so B''s sync does not get stuck'
);
select is((select deleted_at from public.trips), null, 'but B cannot delete A''s trip');
select is((select updated_at from public.trips), 2001::bigint, 'the trip is newer than B''s copy, so B gets it back');

update public.trips set title = 'Nagano with Bea', updated_at = 3000;
select results_eq(
  'select title, updated_at from public.trips',
  $$ values ('Nagano with Bea', 3000::bigint) $$,
  'B can still change other things on the trip'
);


-- As A, who created it --------------------------------------------------------

set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
update public.trips set deleted_at = 4000, updated_at = 4000;
select is((select deleted_at from public.trips), 4000::bigint, 'A can delete it');

set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
update public.trips set deleted_at = null, updated_at = 5000;
select is((select deleted_at from public.trips), 4000::bigint, 'B cannot bring it back');


-- The server itself -----------------------------------------------------------

reset role;
set local request.jwt.claims to '';
update public.trips set deleted_at = null, updated_at = 6000;
select is((select deleted_at from public.trips), null, 'the server can');

select * from finish();
rollback;
