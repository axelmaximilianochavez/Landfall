-- Tests for events: what an older app leaves out, photos without a stay or place, the lock.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- A made a dinner. B is a member, C is not.

begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com');
insert into public.trips (id, title, kind, has_timeline, owner_user_id, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'Dinner', 'hangout', false, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 100);
insert into public.trips (id, title, owner_user_id, updated_at) values
  ('22222222-2222-4222-8222-222222222222', 'Lisbon', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 100);
insert into public.trip_members (trip_id, user_id) values
  ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

create function pg_temp.dinner() returns text language sql as $$
  select concat_ws(' ', title, kind, has_timeline, has_expenses, has_photos)
  from public.trips where id = '11111111-1111-4111-8111-111111111111'
$$;
grant execute on function pg_temp.dinner() to authenticated;

select is(
  (select concat_ws(' ', kind, has_timeline, has_expenses, has_photos) from public.trips where title = 'Lisbon'),
  'trip t t t', 'without the new columns it is a trip with everything on');

set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.trips (id, title, updated_at) values ('11111111-1111-4111-8111-111111111111', 'Big dinner', 200)
  on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at;
select is(pg_temp.dinner(), 'Big dinner hangout f t t', 'an older app renames it and turns nothing on');

select lives_ok($$
  insert into public.photos (id, trip_id, item_id, uri, taken_at, updated_at) values
    ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', null, 'file:///p.jpg', 1, 300)
$$, 'B adds a photo to the event itself');
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is((select count(*) from public.photos), 1::bigint, 'and A sees it');

select pg_temp.act_as('cccccccc-cccc-4ccc-8ccc-cccccccccccc');
select is((select count(*) from public.photos), 0::bigint, 'C does not');
select throws_ok($$
  insert into public.photos (id, trip_id, item_id, uri, taken_at, updated_at) values
    ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', null, 'file:///x.jpg', 1, 300)
$$, '42501', null, 'and cannot add one');

select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
update public.trips set has_timeline = true, updated_at = 400 where title = 'Big dinner';
select is(pg_temp.dinner(), 'Big dinner hangout t t t', 'B can turn the timeline on');
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set locked_at = 1000, updated_at = 1000 where title = 'Big dinner';
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
update public.trips set has_timeline = false, updated_at = 2000 where title = 'Big dinner';
select is(pg_temp.dinner(), 'Big dinner hangout t t t', 'but not off while the plan is locked');

select * from finish();
rollback;
