-- The first upload from a phone, the way sync sends it: a PostgREST upsert
-- ("insert, or update if the id is there") of brand-new rows into every
-- synced table, parents first. Postgres checks more rules for an upsert than
-- for a plain insert, so plain inserts alone can miss a refusal.

begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com');

set local role authenticated;
set local request.jwt.claims to
  '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated", "email": "a@example.com"}';

select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Lisbon', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000)
     on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at $$,
  'a new trip uploads'
);
select lives_ok(
  $$ insert into public.people (id, trip_id, display_name, user_id, updated_at) values
       ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'Me',
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1000),
       ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Ana', null, 1000)
     on conflict (id) do update set display_name = excluded.display_name, updated_at = excluded.updated_at $$,
  'new people upload'
);
select lives_ok(
  $$ insert into public.segments (id, trip_id, name, updated_at)
     values ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111', 'Porto', 1000)
     on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at $$,
  'a new segment uploads'
);
select lives_ok(
  $$ insert into public.places (id, trip_id, name, lat, lng, updated_at)
     select id, trip_id, name, lat, lng, updated_at from json_populate_recordset(null::public.places,
       '[{"id": "55555555-5555-4555-8555-555555555555", "trip_id": "11111111-1111-4111-8111-111111111111",
          "name": "Hotel", "lat": 38.7139, "lng": -9.1334, "updated_at": 1000}]')
     on conflict (id) do update set name = excluded.name, updated_at = excluded.updated_at $$,
  'a new place uploads, with its map position as JSON, like the app sends it'
);
select results_eq(
  $$ select lat::text, lng::text from public.places where id = '55555555-5555-4555-8555-555555555555' $$,
  $$ values ('38.7139', '-9.1334') $$,
  'the map position keeps its decimals'
);
select lives_ok(
  $$ insert into public.items (id, trip_id, kind, title, updated_at)
     values ('66666666-6666-4666-8666-666666666666', '11111111-1111-4111-8111-111111111111', 'flight', 'TP 1234', 1000)
     on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at $$,
  'a new item uploads'
);
select lives_ok(
  $$ insert into public.item_people (id, item_id, person_id, updated_at)
     values ('77777777-7777-4777-8777-777777777777', '66666666-6666-4666-8666-666666666666',
             '33333333-3333-4333-8333-333333333333', 1000)
     on conflict (id) do update set updated_at = excluded.updated_at $$,
  'a new item person uploads'
);
-- An exchange rate with decimals: 1 VND in EUR.
select lives_ok(
  $$ insert into public.expenses (id, trip_id, description, amount_minor, currency, rate_to_base_micros, paid_by_person_id, spent_at, updated_at)
     select id, trip_id, description, amount_minor, currency, rate_to_base_micros, paid_by_person_id, spent_at, updated_at
     from json_populate_recordset(null::public.expenses,
       '[{"id": "77777777-7777-4777-8777-777777777777", "trip_id": "11111111-1111-4111-8111-111111111111",
          "description": "Hotel", "amount_minor": 10000000, "currency": "VND", "rate_to_base_micros": 35.839559,
          "paid_by_person_id": "22222222-2222-4222-8222-222222222222", "spent_at": 1000, "updated_at": 1000}]') $$,
  'an exchange rate with decimals uploads'
);
select results_eq(
  $$ select rate_to_base_micros::text from public.expenses where id = '77777777-7777-4777-8777-777777777777' $$,
  $$ values ('35.839559') $$,
  'the exchange rate keeps its decimals'
);

select lives_ok(
  $$ insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at, updated_at)
     values ('88888888-8888-4888-8888-888888888888', '11111111-1111-4111-8111-111111111111', 'Dinner', 4000, 'EUR',
             '22222222-2222-4222-8222-222222222222', 1000, 1000)
     on conflict (id) do update set description = excluded.description, updated_at = excluded.updated_at $$,
  'a new expense uploads'
);
select lives_ok(
  $$ insert into public.expense_shares (id, expense_id, person_id, share_amount_minor, updated_at)
     values ('99999999-9999-4999-8999-999999999999', '88888888-8888-4888-8888-888888888888',
             '33333333-3333-4333-8333-333333333333', 2000, 1000)
     on conflict (id) do update set share_amount_minor = excluded.share_amount_minor, updated_at = excluded.updated_at $$,
  'a new expense share uploads'
);
select lives_ok(
  $$ insert into public.photos (id, trip_id, item_id, uri, taken_at, updated_at)
     values ('aaaaaaaa-0000-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
             '66666666-6666-4666-8666-666666666666', 'file:///photo.jpg', 1000, 1000)
     on conflict (id) do update set uri = excluded.uri, updated_at = excluded.updated_at $$,
  'a new photo uploads'
);
select lives_ok(
  $$ insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at, updated_at)
     values ('bbbbbbbb-0000-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111',
             '33333333-3333-4333-8333-333333333333', '22222222-2222-4222-8222-222222222222', 2000, 'EUR', 1000, 1000)
     on conflict (id) do update set amount_minor = excluded.amount_minor, updated_at = excluded.updated_at $$,
  'a new settlement uploads'
);

select is(
  (select role from public.trip_members where trip_id = '11111111-1111-4111-8111-111111111111'),
  'owner',
  'the uploader is the trip''s owner and first member'
);
select lives_ok(
  $$ insert into public.trips (id, title, owner_user_id, updated_at)
     values ('11111111-1111-4111-8111-111111111111', 'Lisbon 2027', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2000)
     on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at $$,
  'uploading the same trip again updates it'
);

reset role;
select * from finish();
rollback;
