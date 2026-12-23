-- Tests for photo files: only people on the trip can add, see and remove
-- them, and there is a limit. pgTAP, run with `pnpm supabase:test`.
-- A owns a trip. B is a stranger.

begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com');

select is(
  (select public from storage.buckets where id = 'trip-photos'), false,
  'the bucket is private'
);
select is(private.photo_trip('../secret.jpg'), null, 'a strange name belongs to no trip');
select is(
  private.photo_trip('11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg'),
  '11111111-1111-4111-8111-111111111111'::uuid,
  'the trip comes from the file name'
);

-- As A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
insert into public.trips (id, title) values ('11111111-1111-4111-8111-111111111111', 'Nagano');

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('trip-photos', '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg') $$,
  'A can add a photo to their trip'
);
select is((select count(*)::int from storage.objects), 1, 'A sees it');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('trip-photos', 'hello.jpg') $$,
  '42501', null, 'not outside a trip'
);

-- As B.
set local request.jwt.claims to '{"sub": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "role": "authenticated"}';
select is((select count(*)::int from storage.objects), 0, 'B sees nothing');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('trip-photos', '11111111-1111-4111-8111-111111111111/33333333-3333-4333-8333-333333333333.jpg') $$,
  '42501', null, 'B cannot add to A''s trip'
);

-- The limits. As the server: fill the trip up to 299 photos.
reset role;
insert into storage.objects (bucket_id, name)
  select 'trip-photos', '11111111-1111-4111-8111-111111111111/' || gen_random_uuid() || '.jpg'
  from generate_series(1, 298);
set local role authenticated;
set local request.jwt.claims to '{"sub": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "role": "authenticated"}';
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('trip-photos', '11111111-1111-4111-8111-111111111111/44444444-4444-4444-8444-444444444444.jpg') $$,
  'photo 300 fits'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('trip-photos', '11111111-1111-4111-8111-111111111111/55555555-5555-4555-8555-555555555555.jpg') $$,
  '42501', null, 'photo 301 does not'
);

insert into public.trips (id, title) values ('66666666-6666-4666-8666-666666666666', 'Porto');
select ok(private.photo_room('66666666-6666-4666-8666-666666666666'), 'another trip still has room');
reset role;
update storage.objects set metadata = '{"size": 900000000}'
  where name like '%/22222222-2222-4222-8222-222222222222.jpg';
select ok(not private.photo_room('66666666-6666-4666-8666-666666666666'), 'no room for anyone at 900 MB');

select * from finish();
rollback;
