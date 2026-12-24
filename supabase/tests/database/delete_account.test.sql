-- Tests for "Delete account": what goes away, and what friends keep.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- A made "Alone" (nobody joined) and "Shared" (C joined first, then B).
-- B made "Bens", and A is in it.

begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com');
insert into public.trips (id, title, owner_user_id, updated_at, locked_at) values
  ('11111111-1111-4111-8111-111111111111', 'Alone', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000, null),
  ('22222222-2222-4222-8222-222222222222', 'Shared', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000, 1000),
  ('33333333-3333-4333-8333-333333333333', 'Bens', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1000, null);
insert into public.trip_members (trip_id, user_id, joined_at) values
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', now() - interval '1 day'),
  ('22222222-2222-4222-8222-222222222222', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', now() - interval '2 days'),
  ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', now());
insert into public.people (id, trip_id, display_name, email, avatar_uri, user_id, updated_at) values
  ('a1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Ana', 'a@example.com', 'x', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000),
  ('a2000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Ana', 'a@example.com', 'x', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000),
  ('b2000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Ben', 'b@example.com', 'x', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1000),
  ('c2000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', 'Cleo', 'c@example.com', 'x', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 1000),
  ('a3000000-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333', 'Ana', 'a@example.com', 'x', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000);

-- "Alone" has one row in every table.
insert into public.segments (id, trip_id, name, sort_order, updated_at) values
  ('51000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Porto', 0, 1000);
insert into public.places (id, trip_id, name, updated_at) values
  ('61000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Cafe', 1000);
insert into public.items (id, trip_id, segment_id, to_place_id, kind, title, updated_at) values
  ('71000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   '51000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001', 'activity', 'Coffee', 1000);
insert into public.item_people (id, item_id, person_id, updated_at) values
  ('81000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 1000);
insert into public.photos (id, trip_id, item_id, uri, taken_at, updated_at) values
  ('91000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '71000000-0000-4000-8000-000000000001', '', 1000, 1000);
insert into public.expenses (id, trip_id, item_id, description, amount_minor, currency, rate_to_base_micros, paid_by_person_id, split_mode, spent_at, updated_at) values
  ('e1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', '71000000-0000-4000-8000-000000000001',
   'Coffee', 500, 'JPY', 1000000, 'a1000000-0000-4000-8000-000000000001', 'equal', 1000, 1000),
  ('e2000000-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', null,
   'Dinner', 9000, 'JPY', 1000000, 'a2000000-0000-4000-8000-000000000002', 'equal', 1000, 1000);
insert into public.expense_shares (id, expense_id, person_id, share_amount_minor, updated_at) values
  ('f1000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 500, 1000);
insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at, updated_at) values
  ('d1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 1, 'JPY', 1000, 1000);
insert into public.trip_invites (trip_id, created_by) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
insert into storage.objects (bucket_id, name) values
  ('trip-photos', '11111111-1111-4111-8111-111111111111/91000000-0000-4000-8000-000000000001.jpg'),
  ('trip-photos', '22222222-2222-4222-8222-222222222222/92000000-0000-4000-8000-000000000002.jpg');

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[phone-b]');
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select public.save_push_phone('ExponentPushToken[phone-a]');
select public.send_feedback('Hello', '1.0.0', 'Pixel');
reset role;
delete from private.inbox;
insert into private.inbox (user_id, trip_id, by_user, what, message) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'joined', null),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'asks', 'Pay me'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'stops_changed', null);
delete from net.http_request_queue;


-- Who can ----------------------------------------------------------------------

set local role anon;
select throws_ok($$ select public.delete_my_account() $$, '42501', null, 'not when signed out');
set local role authenticated;
select throws_ok(
  $$ select private.erase_account('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') $$, '42501', null,
  'nobody can delete someone else'
);


-- First the photo files --------------------------------------------------------

select is(
  public.delete_my_account(),
  array['11111111-1111-4111-8111-111111111111/91000000-0000-4000-8000-000000000001.jpg'],
  'it asks to remove the files of "Alone", and not the ones friends still use'
);
reset role;
select is((select count(*) from auth.users), 3::bigint, 'nothing is deleted yet');
select is((select count(*) from public.trips), 3::bigint, 'no event either');

-- What the Storage API does.
set local storage.allow_delete_query to 'true';
delete from storage.objects where name like '11111111%';


-- Then the account -------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(public.delete_my_account(), '{}'::text[], 'no files left: done');
reset role;

select is((select count(*) from auth.users where email = 'a@example.com'), 0::bigint, 'the account is gone');
select is(
  (select count(*) from private.feedback) + (select count(*) from private.push_phones where token like '%phone-a%'),
  0::bigint, 'with its feedback and phone'
);
select results_eq(
  'select title from public.trips order by title', $$ values ('Bens'), ('Shared') $$, 'only "Alone" is gone'
);
select is(
  (select count(*) from public.segments) + (select count(*) from public.places) + (select count(*) from public.items)
    + (select count(*) from public.item_people) + (select count(*) from public.photos)
    + (select count(*) from public.expense_shares) + (select count(*) from public.settlements)
    + (select count(*) from public.trip_invites),
  0::bigint, 'with everything in it'
);


-- What friends keep ------------------------------------------------------------

select is(
  (select owner_user_id from public.trips where title = 'Shared'),
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid, 'C joined first, so "Shared" is C''s now'
);
select is(
  (select role from public.trip_members where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'), 'owner', 'also in the members'
);
select ok((select updated_at > 1000 from public.trips where title = 'Shared'), 'the friends'' phones get the new owner');
select is((select locked_at from public.trips where title = 'Shared'), 1000::bigint, 'its plan stays locked');
select results_eq(
  $$ select display_name, user_id, email, avatar_uri, updated_at > 1000 from public.people
     where id in ('a2000000-0000-4000-8000-000000000002', 'a3000000-0000-4000-8000-000000000003') $$,
  $$ values ('Ana', null::uuid, null::text, null::text, true), ('Ana', null, null, null, true) $$,
  'Ana''s name stays, without account, email and picture'
);
select is((select count(*) from public.people where email is not null), 2::bigint, 'the others keep theirs');
select is((select amount_minor from public.expenses), 9000::bigint, 'the dinner Ana paid still counts');
select is((select count(*) from storage.objects), 1::bigint, 'the photos of "Shared" stay');
select is(
  (select owner_user_id from public.trips where title = 'Bens'),
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid, 'B''s own event is still B''s'
);
select is((select count(*) from net.http_request_queue), 0::bigint, 'nobody gets a message about it');
select is(
  (select array_agg(what) from private.inbox), array['stops_changed'],
  'A''s list is gone, and what A did is gone from B''s. B''s line about C stays'
);


-- After it ---------------------------------------------------------------------

-- Another phone of A's still has a key for up to an hour.
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(public.delete_my_account(), '{}'::text[], 'asking again is fine, if the first answer got lost');
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select throws_ok(
  $$ insert into public.trips (id, title) values ('44444444-4444-4444-8444-444444444444', 'Ghost') $$,
  '23503', null, 'and nothing new can be saved'
);

select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
update public.trips set locked_at = null, updated_at = updated_at + 1 where title = 'Shared';
select is((select locked_at from public.trips), null, 'C can unlock the plan now');

-- "Delete user" in the Supabase dashboard skips all this, but leaves no
-- owner that does not exist.
reset role;
set local request.jwt.claims to '';
delete from auth.users where email = 'b@example.com';
select is((select owner_user_id from public.trips where title = 'Bens'), null, 'a deleted user owns nothing');

select * from finish();
rollback;
