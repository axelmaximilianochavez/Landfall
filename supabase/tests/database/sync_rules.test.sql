-- Tests for the sync tables: who can see and change what, last write wins,
-- and invites. pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- A owns a trip. B is a stranger until B joins with A's invite.
-- D joins as a typed name already on the trip. C tries a cancelled invite.

begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com'),
  ('dddddddd-0000-4ddd-8ddd-dddddddddddd', 'd@example.com');


-- As A: make a trip with people, an expense and its shares --------------------

set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';

select lives_ok(
  $$ insert into public.trips (id, title, created_at, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Nagano', 1000, 1000) $$,
  'A can add a trip'
);
select is(
  (select owner_user_id from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'the trip owner is A'
);
select is(
  (select role from public.trip_members where trip_id = '11111111-1111-4111-8111-111111111111'),
  'owner',
  'A is the first member, as owner'
);
select throws_ok(
  $$ insert into public.trips (id, title, owner_user_id)
     values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Not mine', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$,
  '42501', null,
  'A cannot add a trip owned by someone else'
);
select lives_ok(
  $$ insert into public.people (id, trip_id, display_name, user_id) values
       ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Axel', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
       ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Mia', null) $$,
  'A can add themselves and a typed name'
);
select throws_ok(
  $$ insert into public.people (id, trip_id, display_name, user_id)
     values ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', '11111111-1111-4111-8111-111111111111', 'Bea', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$,
  '42501', null,
  'A cannot add another account to the trip'
);
select lives_ok(
  $$ insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at)
     values ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Onsen', 3000, 'JPY',
             '22222222-2222-4222-8222-222222222222', 1000) $$,
  'A can add an expense'
);
select lives_ok(
  $$ insert into public.expense_shares (id, expense_id, person_id, share_amount_minor) values
       ('55555555-5555-4555-8555-555555555555', '44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 1500),
       ('66666666-6666-4666-8666-666666666666', '44444444-4444-4444-8444-444444444444', '33333333-3333-4333-8333-333333333333', 1500) $$,
  'A can add the expense''s shares'
);
select throws_ok(
  $$ delete from public.trips where id = '11111111-1111-4111-8111-111111111111' $$,
  '42501', null,
  'nobody can hard-delete a row'
);

-- Last write wins, and the server sets its own clock.
update public.trips set title = 'Old title', updated_at = 500
  where id = '11111111-1111-4111-8111-111111111111';
select is(
  (select title from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'Nagano',
  'an older change does not overwrite a newer one'
);
update public.trips set title = 'Nagano 2027', updated_at = 2000, server_updated_at = '2000-01-01'
  where id = '11111111-1111-4111-8111-111111111111';
select is(
  (select title from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'Nagano 2027',
  'a newer change is saved'
);
select ok(
  (select server_updated_at > '2020-01-01' from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'server_updated_at comes from the server, not the phone'
);

select lives_ok(
  $$ insert into public.trip_invites (token, trip_id)
     values ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111') $$,
  'A can make an invite for the trip'
);


-- As B, before joining: sees and changes nothing -------------------------------

set local request.jwt.claims to
  '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated", "email": "b@example.com"}';

select is_empty($$ select 1 from public.trips $$, 'B cannot see A''s trip');
select is_empty($$ select 1 from public.expenses $$, 'B cannot see A''s expenses');
select is_empty($$ select 1 from public.expense_shares $$, 'B cannot see A''s expense shares');
select is_empty($$ select 1 from public.trip_invites $$, 'B cannot see A''s invites');
select throws_ok(
  $$ insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at)
     values ('ffffffff-ffff-4fff-8fff-ffffffffffff', '11111111-1111-4111-8111-111111111111', 'Sneaky', 1, 'JPY',
             '22222222-2222-4222-8222-222222222222', 1) $$,
  '42501', null,
  'B cannot add an expense to A''s trip'
);
update public.trips set title = 'Hacked', updated_at = 9999
  where id = '11111111-1111-4111-8111-111111111111';
select throws_ok(
  $$ select public.join_trip('12345678-1234-4234-8234-123456789012', '77777777-7777-4777-8777-777777777777', 'Bea') $$,
  'P0002', null,
  'a wrong invite token does not work'
);
select is(
  public.invite_preview('99999999-9999-4999-8999-999999999999') ->> 'title',
  'Nagano 2027',
  'with the invite, B can see the trip title before joining'
);
select is(
  (public.invite_preview('99999999-9999-4999-8999-999999999999') -> 'people')::jsonb,
  '[{"id": "22222222-2222-4222-8222-222222222222", "name": "Axel", "linked": true},
    {"id": "33333333-3333-4333-8333-333333333333", "name": "Mia", "linked": false}]'::jsonb,
  'and the people on it, nothing more'
);
select throws_ok(
  $$ select public.invite_preview('12345678-1234-4234-8234-123456789012') $$,
  'P0002', null,
  'a wrong invite token shows nothing'
);


-- As B, joining with the invite ------------------------------------------------

select is(
  public.join_trip('99999999-9999-4999-8999-999999999999', '77777777-7777-4777-8777-777777777777', 'Bea',
                   '22222222-2222-4222-8222-222222222222'),
  '11111111-1111-4111-8111-111111111111'::uuid,
  'B joins the trip with the invite'
);
select is(
  (select user_id from public.people where id = '22222222-2222-4222-8222-222222222222'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'joining cannot pick a person who has an account'
);
select is(
  (select count(*)::int from public.people where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'so B gets a new person row'
);
select is(
  (select title from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'Nagano 2027',
  'B now sees the trip, and B''s earlier change was not saved'
);
select is(
  (select count(*)::int from public.expense_shares),
  2,
  'B now sees the expense shares'
);
select lives_ok(
  $$ select public.join_trip('99999999-9999-4999-8999-999999999999', '88888888-8888-4888-8888-888888888888', 'Bea') $$,
  'joining twice is fine'
);
select is(
  (select count(*)::int from public.people where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'B is in the trip''s people once'
);

-- B cannot take the trip or A's person row.
update public.trips set owner_user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', updated_at = 3000
  where id = '11111111-1111-4111-8111-111111111111';
select is(
  (select owner_user_id from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'the owner cannot be changed'
);
update public.people set user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', updated_at = 3000
  where id = '22222222-2222-4222-8222-222222222222';
select is(
  (select user_id from public.people where id = '22222222-2222-4222-8222-222222222222'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid,
  'B cannot take A''s person row'
);

-- Sync uploads with "insert, or update if the id is there" (a PostgREST upsert).
-- For a row that exists, only the update rules apply, so a member who is not
-- the owner can still save changes to the trip.
select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Nagano with Bea', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 4000)
     on conflict (id) do update
       set title = excluded.title, owner_user_id = excluded.owner_user_id, updated_at = excluded.updated_at $$,
  'B can upload a change to A''s trip the way sync does'
);
select is(
  (select title from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'Nagano with Bea',
  'the uploaded change is saved'
);
insert into public.trips (id, title, owner_user_id, updated_at)
  values ('11111111-1111-4111-8111-111111111111', 'Older upload', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 3500)
  on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at;
select is(
  (select title from public.trips where id = '11111111-1111-4111-8111-111111111111'),
  'Nagano with Bea',
  'an older upload is ignored'
);
select lives_ok(
  $$ insert into public.expense_shares (id, expense_id, person_id, share_amount_minor, updated_at, deleted_at)
     values ('66666666-6666-4666-8666-666666666666', '44444444-4444-4444-8444-444444444444',
             '33333333-3333-4333-8333-333333333333', 1500, 4000, 4000)
     on conflict (id) do update set deleted_at = excluded.deleted_at, updated_at = excluded.updated_at $$,
  'B can upload a soft delete of a share'
);
select lives_ok(
  $$ insert into public.people (id, trip_id, display_name, user_id, updated_at)
     values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Axel C.',
             'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 4000)
     on conflict (id) do update
       set display_name = excluded.display_name, user_id = excluded.user_id, updated_at = excluded.updated_at $$,
  'B can upload a change to A''s person row'
);
select throws_ok(
  $$ insert into public.trips (id, title, owner_user_id)
     values ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Not mine', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') $$,
  '42501', null,
  'B still cannot add a new trip owned by A'
);

set local request.jwt.claims to
  '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated", "email": "c@example.com"}';
select throws_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Stolen', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 9000)
     on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at $$,
  '42501', null,
  'a stranger cannot upload a change to A''s trip'
);


-- As D: joins as Mia, a typed name already on the trip ---------------------------

set local request.jwt.claims to
  '{"sub": "dddddddd-0000-4ddd-8ddd-dddddddddddd", "role": "authenticated", "email": "d@example.com"}';
select is(
  public.join_trip('99999999-9999-4999-8999-999999999999', 'abababab-abab-4bab-8bab-abababababab', 'Dee',
                   '33333333-3333-4333-8333-333333333333'),
  '11111111-1111-4111-8111-111111111111'::uuid,
  'D joins and picks Mia as "that''s me"'
);
select is(
  (select user_id from public.people where id = '33333333-3333-4333-8333-333333333333'),
  'dddddddd-0000-4ddd-8ddd-dddddddddddd'::uuid,
  'Mia''s row is now linked to D'
);
select is(
  (select count(*)::int from public.people where user_id = 'dddddddd-0000-4ddd-8ddd-dddddddddddd'),
  1,
  'and no second person was made for D'
);
select ok(
  (select updated_at > created_at from public.people where id = '33333333-3333-4333-8333-333333333333'),
  'the change is newer, so phones download it'
);
select is(
  (select email from public.people where id = '33333333-3333-4333-8333-333333333333'),
  'd@example.com',
  'and Mia gets D''s email'
);

-- Signed out, and a cancelled invite --------------------------------------------

reset role;
set local role anon;
select throws_ok($$ select 1 from public.trips $$, '42501', null, 'signed-out users get nothing');
select throws_ok(
  $$ select public.join_trip('99999999-9999-4999-8999-999999999999', '77777777-7777-4777-8777-777777777777', 'X') $$,
  '42501', null,
  'signed-out users cannot join'
);
select throws_ok(
  $$ select public.invite_preview('99999999-9999-4999-8999-999999999999') $$,
  '42501', null,
  'signed-out users cannot see an invite'
);

reset role;
set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';
update public.trip_invites set revoked_at = now() where token = '99999999-9999-4999-8999-999999999999';

set local request.jwt.claims to
  '{"sub": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "role": "authenticated", "email": "c@example.com"}';
select throws_ok(
  $$ select public.join_trip('99999999-9999-4999-8999-999999999999', '88888888-8888-4888-8888-888888888888', 'Cy') $$,
  'P0002', null,
  'a cancelled invite does not work'
);
select throws_ok(
  $$ select public.invite_preview('99999999-9999-4999-8999-999999999999') $$,
  'P0002', null,
  'a cancelled invite shows nothing'
);

reset role;
select * from finish();
rollback;
