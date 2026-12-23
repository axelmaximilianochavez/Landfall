-- Tests for locking a trip's plan: who can, what it stops, what stays open.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- A created the trip. B is a member. The lock is set at time 1000.

begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- What friends would be told, oldest first.
create view pg_temp.sent as
  select id, convert_from(body, 'utf8')::jsonb ->> 'title' as title from net.http_request_queue;
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
grant execute on function pg_temp.act_as(text) to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');
insert into public.trips (id, title, owner_user_id, updated_at) values
  ('11111111-1111-4111-8111-111111111111', 'Lisbon', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 100);
insert into public.trip_members (trip_id, user_id) values
  ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
insert into public.people (id, trip_id, display_name, user_id, updated_at) values
  ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 100),
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Ben', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 100);
insert into public.segments (id, trip_id, name, updated_at) values
  ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Sintra', 100);
insert into public.items (id, trip_id, kind, title, details, updated_at) values
  ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111', 'flight', 'TP 1',
   '{"kind": "flight", "seat": "1A", "gate": "10"}', 100);

-- The way sync uploads a row: insert, or update when it is there.
create function pg_temp.send_item(item uuid, new_title text, new_details jsonb, at bigint) returns void language sql as $$
  insert into public.items (id, trip_id, kind, title, details, updated_at)
  values (item, '11111111-1111-4111-8111-111111111111', 'flight', new_title, new_details, at)
  on conflict (id) do update
    set title = excluded.title, details = excluded.details, deleted_at = excluded.deleted_at, updated_at = excluded.updated_at
$$;
create function pg_temp.item(item uuid) returns text language sql as $$
  select concat_ws(' ', title, details ->> 'seat', details ->> 'gate', updated_at, 'gone ' || deleted_at)
  from public.items where id = item
$$;
grant execute on function pg_temp.send_item(uuid, text, jsonb, bigint), pg_temp.item(uuid) to authenticated;


-- Who can lock ------------------------------------------------------------------

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select public.save_push_phone('ExponentPushToken[phone-a]');
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select public.save_push_phone('ExponentPushToken[phone-b]');
update public.trips set locked_at = 900, updated_at = 900;
select is((select locked_at from public.trips), null, 'B cannot lock A''s trip');
select is((select updated_at from public.trips), 901::bigint, 'and gets the unlocked trip back');

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set locked_at = 1000, updated_at = 1000;
select is((select locked_at from public.trips), 1000::bigint, 'A can');

select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
update public.trips set locked_at = null, updated_at = 1100;
select is((select locked_at from public.trips), 1000::bigint, 'B cannot unlock it');


-- What it stops --------------------------------------------------------------------

select lives_ok(
  $$ select pg_temp.send_item('55555555-5555-4555-8555-555555555555', 'TP 2', '{"kind": "flight", "seat": "1A", "gate": "10"}', 2000) $$,
  'a change is not an error, so sync does not get stuck'
);
select is(pg_temp.item('55555555-5555-4555-8555-555555555555'), 'TP 1 1A 10 2001', 'but it is undone, a little newer');

select pg_temp.send_item('66666666-6666-4666-8666-666666666666', 'New one', '{"kind": "flight"}', 2000);
select is(pg_temp.item('66666666-6666-4666-8666-666666666666'), 'New one 2001 gone 2000', 'a new item is saved as deleted');

update public.items set deleted_at = 2100, updated_at = 2100 where id = '55555555-5555-4555-8555-555555555555';
select is(pg_temp.item('55555555-5555-4555-8555-555555555555'), 'TP 1 1A 10 2101', 'an item cannot be removed');

insert into public.item_people (id, item_id, person_id, updated_at) values
  ('77777777-7777-4777-8777-777777777777', '55555555-5555-4555-8555-555555555555', '33333333-3333-4333-8333-333333333333', 2000);
select is((select deleted_at from public.item_people), 2000::bigint, 'nobody can be put on an item');

update public.segments set sort_order = 3, updated_at = 2000;
select is((select sort_order from public.segments), 0, 'destinations keep their order');

update public.trips set album_url = 'https://photos.app.goo.gl/x', title = 'Porto', updated_at = 2000;
select is((select title || coalesce(album_url, ' without album') from public.trips), 'Lisbon without album', 'the album and the name stay');

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.segments set name = 'Porto', updated_at = 3000;
select is((select name from public.segments), 'Sintra', 'not even A, until it is unlocked');


reset role;
select is((select array_agg(title order by id) from pg_temp.sent), array['Ana updated Lisbon'],
  'B hears about the lock, and nobody about changes that were undone');
set local role authenticated;


-- What stays open -------------------------------------------------------------------

select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select pg_temp.send_item('55555555-5555-4555-8555-555555555555', 'TP 1', '{"kind": "flight", "seat": "1A", "gate": "22"}', 3000);
select is(pg_temp.item('55555555-5555-4555-8555-555555555555'), 'TP 1 1A 22 3000', 'a flight still gets its new gate');
select pg_temp.send_item('55555555-5555-4555-8555-555555555555', 'TP 1', '{"kind": "flight", "seat": "9F", "gate": "30"}', 3100);
select is(pg_temp.item('55555555-5555-4555-8555-555555555555'), 'TP 1 1A 22 3101', 'but not a new seat');

insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at, updated_at) values
  ('88888888-8888-4888-8888-888888888888', '11111111-1111-4111-8111-111111111111', 'Dinner', 500, 'EUR',
   '33333333-3333-4333-8333-333333333333', 1000, 3000);
insert into public.photos (id, trip_id, item_id, uri, taken_at, updated_at) values
  (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '55555555-5555-4555-8555-555555555555', 'x', 1000, 3000);
insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at, updated_at) values
  (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333',
   '22222222-2222-4222-8222-222222222222', 500, 'EUR', 1000, 3000);
select is(
  (select count(*) from public.expenses where deleted_at is null)
  + (select count(*) from public.photos where deleted_at is null)
  + (select count(*) from public.settlements where deleted_at is null),
  3::bigint, 'expenses, photos and payments still work'
);
reset role;
select is((select title from pg_temp.sent order by id offset 1 limit 1), 'Ben updated Lisbon', 'and A hears about them');


-- Made before the lock, sent after it ----------------------------------------------------

-- The server's own change, so the next copy is the older one.
reset role;
select set_config('request.jwt.claims', '', true);
update public.trips set locked_at = 5000, updated_at = 5000;
set local role authenticated;
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select pg_temp.send_item('99999999-9999-4999-8999-999999999999', 'Offline', '{"kind": "flight"}', 4000);
select is(pg_temp.item('99999999-9999-4999-8999-999999999999'), 'Offline 4000', 'an item added in time is kept');
update public.segments set name = 'Belem', updated_at = 4900;
select is((select name from public.segments), 'Belem', 'and a change made in time');


-- Unlocked again ------------------------------------------------------------------------

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set locked_at = null, updated_at = 6000;
select is((select locked_at from public.trips), null, 'A can unlock it');
select pg_temp.act_as('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
update public.segments set name = 'Porto', deleted_at = 6100, updated_at = 6100;
select is((select deleted_at from public.segments), 6100::bigint, 'and remove it');
select is((select name from public.segments), 'Porto', 'then B can change it again');

select pg_temp.act_as('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
update public.trips set locked_at = 7000, updated_at = 7000;
update public.trips set deleted_at = 8000, updated_at = 8000;
reset role;
select is((select deleted_at from public.trips), 8000::bigint, 'A can still delete a locked trip');
select is((select title from public.trips), 'Lisbon', 'and nothing else about it changed');

select * from finish();
rollback;
