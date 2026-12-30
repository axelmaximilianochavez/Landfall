-- Tests for the inbox: what each person sees in their list, and nobody else's.
-- pgTAP, run with `pnpm supabase:test`. Everything is rolled back.
--
-- Ana, Ben and Cy share an event. Dee is only a typed name. Eve is a stranger.
-- Nobody has a phone for notifications: the list must fill up anyway.

begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true)
$$;
-- Someone's list, newest first: "Ana expense_added 2 Taxi, Tea".
create function pg_temp.list_of(who text) returns text[] language plpgsql as $$
begin
  perform set_config('role', 'none', true);
  perform pg_temp.act_as(who);
  perform set_config('role', 'authenticated', true);
  return (select array_agg(concat_ws(' ', m.who, m.what, nullif(m.count, 0), nullif(array_to_string(m.names, ', '), ''), m.message)) from public.my_inbox() m);
end;
$$;
-- Does this as someone, some minutes after the last thing.
create function pg_temp.does(who text, change text) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(who);
  perform set_config('role', 'authenticated', true);
  execute change;
  perform set_config('role', 'none', true);
end;
$$;
create function pg_temp.later(gap interval) returns void language sql as $$
  update private.inbox set at = at - gap
$$;
create function pg_temp.clear() returns void language sql as $$ delete from private.inbox $$;
grant execute on all functions in schema pg_temp to authenticated;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b@example.com'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'c@example.com'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'e@example.com');
create view pg_temp.ids as select
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as ana, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' as ben,
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc' as cy, 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' as eve;
grant select on pg_temp.ids to authenticated;


-- Joining -------------------------------------------------------------------------

select pg_temp.does(ana, $$
  insert into public.trips (id, title) values ('11111111-1111-4111-8111-111111111111', 'Lisbon');
  insert into public.people (id, trip_id, display_name, user_id) values
    ('aaaaaaaa-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Ana', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  insert into public.trip_invites (token, trip_id) values
    ('99999999-9999-4999-8999-999999999999', '11111111-1111-4111-8111-111111111111');
$$) from pg_temp.ids;
select is((select count(*) from private.inbox), 0::bigint, 'alone in an event: nothing to tell');
select pg_temp.does(ben, $$ select public.join_trip('99999999-9999-4999-8999-999999999999', 'bbbbbbbb-0000-4000-8000-000000000000', 'Ben') $$) from pg_temp.ids;
select pg_temp.does(cy, $$ select public.join_trip('99999999-9999-4999-8999-999999999999', 'cccccccc-0000-4000-8000-000000000000', 'Cy') $$) from pg_temp.ids;
select is(pg_temp.list_of(ana), array['Cy joined', 'Ben joined'], 'Ana sees who joined, newest first') from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Cy joined'], 'Ben sees only who came after him') from pg_temp.ids;
select is(pg_temp.list_of(cy), null, 'your own changes are not in your list') from pg_temp.ids;
select is(pg_temp.list_of(eve), null, 'a stranger sees nothing') from pg_temp.ids;
reset role;
select pg_temp.clear();


-- Expenses --------------------------------------------------------------------------

select pg_temp.does(ana, $$
  insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at) values
    ('e1111111-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Taxi', 98765, 'JPY', 'aaaaaaaa-0000-4000-8000-000000000000', 1000);
  insert into public.expense_shares (id, expense_id, person_id, share_amount_minor) values
    (gen_random_uuid(), 'e1111111-0000-4000-8000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000000', 98765);
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana expense_added 1 Taxi'], 'one line for an expense and its shares') from pg_temp.ids;
select is((select thing from public.my_inbox()), 'e1111111-0000-4000-8000-000000000000'::uuid, 'a tap can open that expense');
select is((select event_id from public.my_inbox()), '11111111-1111-4111-8111-111111111111'::uuid, 'and its event');
select is((select event from public.my_inbox()), 'Lisbon', 'it says which event');
reset role;
select ok((select row_to_json(n)::text !~ '98765|Taxi|Ana|Lisbon' from private.inbox n limit 1), 'the table has no names and no amounts');

select pg_temp.does(ana, $$
  insert into public.expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at) values
    ('e2222222-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Tea', 300, 'JPY', 'aaaaaaaa-0000-4000-8000-000000000000', 1000);
  update public.expenses set amount_minor = 400, updated_at = updated_at + 1 where id = 'e1111111-0000-4000-8000-000000000000';
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana expense_added 2 Taxi, Tea'], 'more of the same goes in the same line') from pg_temp.ids;
select is((select thing from public.my_inbox()), null, 'a tap on two expenses opens the event');
reset role;

-- Someone else's change is never in Ana's line.
select pg_temp.does(cy, $$
  update public.expenses set description = 'Green tea', updated_at = updated_at + 1 where id = 'e2222222-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(
  pg_temp.list_of(ben), array['Cy expense_changed 1 Green tea', 'Ana expense_added 2 Taxi, Green tea'],
  'each person has their own line, with the name as it is now'
) from pg_temp.ids;
select is(pg_temp.list_of(ana), array['Cy expense_changed 1 Green tea'], 'Ana sees only what Cy did') from pg_temp.ids;
reset role;

select pg_temp.later('11 minutes');
select pg_temp.does(ana, $$
  update public.expenses set deleted_at = 5, updated_at = updated_at + 1 where id = 'e1111111-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is((pg_temp.list_of(ben))[1], 'Ana expense_deleted 1 Taxi', 'a deleted expense still says its name') from pg_temp.ids;
select is((select thing from public.my_inbox() limit 1), null, 'but cannot be opened');
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  update public.expenses set rate_to_base_micros = 5, updated_at = updated_at + 1 where id = 'e2222222-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), null, 'an exchange rate that arrives later is not a line') from pg_temp.ids;
reset role;


-- The plan, photos and people ---------------------------------------------------------

select pg_temp.does(ana, $$
  insert into public.segments (id, trip_id, name) values ('51111111-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Alfama');
  insert into public.places (id, trip_id, name) values ('91111111-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Tram stop');
  insert into public.items (id, trip_id, kind, title, to_place_id) values
    ('71111111-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'activity', 'Tram 28', '91111111-0000-4000-8000-000000000000');
  insert into public.item_people (id, item_id, person_id) values
    (gen_random_uuid(), '71111111-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000');
$$) from pg_temp.ids;
select is(
  (select array_agg(line order by line) from unnest(pg_temp.list_of(ben)) line),
  array['Ana plan_added 1 Tram 28', 'Ana stops_changed 1 Alfama'], 'a new stop and a new place, one line each'
) from pg_temp.ids;
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  update public.items set sort_order = 9, segment_id = '51111111-0000-4000-8000-000000000000', updated_at = updated_at + 1
    where id = '71111111-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), null, 'a new order is not a line') from pg_temp.ids;
reset role;
select pg_temp.does(ana, $$
  update public.places set name = 'Other stop', updated_at = updated_at + 1 where id = '91111111-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana plan_changed 1 Tram 28'], 'a new address is a change of the plan') from pg_temp.ids;
select is((select thing from public.my_inbox()), '71111111-0000-4000-8000-000000000000'::uuid, 'and opens it');
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  insert into public.items (id, trip_id, kind, title, details) values
    ('78888888-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'flight', 'TP 1', '{"kind": "flight", "gate": "10"}');
$$) from pg_temp.ids;
select pg_temp.clear();
select pg_temp.does(ana, $$
  update public.items set details = details || '{"gate": "22", "lookedUpAt": "2027-01-01T09:00:00Z"}', updated_at = updated_at + 1
    where id = '78888888-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), null, 'a refresh of a flight is not a line') from pg_temp.ids;
reset role;
select pg_temp.does(ana, $$
  update public.items set details = details || '{"gate": "30"}', updated_at = updated_at + 1
    where id = '78888888-0000-4000-8000-000000000000'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana plan_changed 1 TP 1'], 'a gate typed by hand is') from pg_temp.ids;
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  insert into public.photos (id, trip_id, item_id, uri, taken_at) values
    ('f1111111-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', '71111111-0000-4000-8000-000000000000', 'x', 1000),
    ('f2222222-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', '71111111-0000-4000-8000-000000000000', 'y', 1000);
$$) from pg_temp.ids;
select pg_temp.later('11 minutes');
select pg_temp.does(ana, $$
  update public.photos set storage_path = '11111111-1111-4111-8111-111111111111/x.jpg', updated_at = updated_at + 1
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana photo_added 2'], 'two photos are one line, and a finished upload is none') from pg_temp.ids;
select is((select thing from public.my_inbox()), '71111111-0000-4000-8000-000000000000'::uuid, 'a tap opens the place they are on');
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  insert into public.people (id, trip_id, display_name) values ('dddddddd-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'Dee');
  update public.people set display_name = 'Ana C', updated_at = updated_at + 1 where id = 'aaaaaaaa-0000-4000-8000-000000000000';
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana C person_added 1 Dee'], 'a new person, but not a new name') from pg_temp.ids;
reset role;
select pg_temp.clear();

select pg_temp.does(ana, $$
  update public.trips set title = 'Porto', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111'
$$) from pg_temp.ids;
select pg_temp.does(ana, $$
  update public.trips set album_url = 'https://photos.app.goo.gl/one', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111'
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana C album', 'Ana C updated 1'], 'an album is only its own line') from pg_temp.ids;
reset role;
select pg_temp.clear();


-- Money between people --------------------------------------------------------------

select pg_temp.does(ana, $$
  insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at) values
    (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000', 98765, 'JPY', 1000)
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana C paid_you'], 'Ben sees that he was paid') from pg_temp.ids;
select is(pg_temp.list_of(cy), array['Ana C payment_added 1'], 'Cy sees that there was a payment') from pg_temp.ids;
reset role;
select pg_temp.clear();
-- Dee has no account.
select pg_temp.does(ana, $$
  insert into public.settlements (id, trip_id, from_person_id, to_person_id, amount_minor, currency, paid_at) values
    (gen_random_uuid(), '11111111-1111-4111-8111-111111111111', 'dddddddd-0000-4000-8000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000000', 98765, 'JPY', 1000)
$$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana C paid_you'], 'only the one who was paid hears that') from pg_temp.ids;
select is(pg_temp.list_of(cy), array['Ana C payment_added 1'], 'a friend without an account is not everybody') from pg_temp.ids;
reset role;
select pg_temp.clear();

select pg_temp.act_as(ana) from pg_temp.ids;
set local role authenticated;
select is(
  public.ask_to_pay('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-0000-4000-8000-000000000000', 'Hi'), 'no_phone',
  'asking still says when they get no notifications'
);
reset role;
select is((select count(*) from private.inbox), 0::bigint, 'and then saves nothing, as WhatsApp is offered');
insert into private.push_phones (token, user_id) select 'ExponentPushToken[b]', ben::uuid from pg_temp.ids;
set local role authenticated;
select public.ask_to_pay('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-0000-4000-8000-000000000000', ' Dinner was fun ');
select is(pg_temp.list_of(ben), array['Ana C asks Dinner was fun'], 'a request keeps your text') from pg_temp.ids;
select is(pg_temp.list_of(cy), null, 'nobody else sees it') from pg_temp.ids;
reset role;


-- Seen, old and private ---------------------------------------------------------------

select pg_temp.clear();
select pg_temp.does(ana, $$
  insert into public.items (id, trip_id, kind, title) values ('72222222-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'activity', 'Beach')
$$) from pg_temp.ids;
select pg_temp.does(cy, $$ select public.see_inbox(now()) $$) from pg_temp.ids;
select is((select array_agg(seen) from private.inbox where user_id = ben::uuid), array[false], 'Cy cannot mark Ben''s list') from pg_temp.ids;
select pg_temp.does(ben, $$ select public.see_inbox(now() - interval '1 second') $$) from pg_temp.ids;
select is((select array_agg(seen) from private.inbox where user_id = ben::uuid), array[false], 'a line that came after is still new') from pg_temp.ids;
select pg_temp.does(ben, $$ select public.see_inbox(now(), gen_random_uuid()) $$) from pg_temp.ids;
select is((select array_agg(seen) from private.inbox where user_id = ben::uuid), array[false], 'another event does not count') from pg_temp.ids;
select pg_temp.does(ben, $$ select public.see_inbox(now(), '11111111-1111-4111-8111-111111111111') $$) from pg_temp.ids;
select is((select array_agg(seen) from private.inbox where user_id = ben::uuid), array[true], 'opening the event marks its lines') from pg_temp.ids;
select pg_temp.does(ana, $$
  insert into public.items (id, trip_id, kind, title) values ('73333333-0000-4000-8000-000000000000', '11111111-1111-4111-8111-111111111111', 'activity', 'Castle')
$$) from pg_temp.ids;
select is(
  (select array_agg(line order by line) from unnest(pg_temp.list_of(ben)) line),
  array['Ana C plan_added 1 Beach', 'Ana C plan_added 1 Castle'], 'after you saw it, the next one is a new line'
) from pg_temp.ids;
reset role;

update private.inbox set at = now() - interval '31 days' where user_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
select pg_temp.list_of(ben) from pg_temp.ids;
reset role;
select is((select count(*) from private.inbox where user_id = cy::uuid), 0::bigint, 'after 30 days it is gone, for everyone') from pg_temp.ids;

set local role authenticated;
select throws_ok($$ select * from private.inbox $$, '42501', null, 'nobody can read the table');
select throws_ok(
  $$ select private.remember('11111111-1111-4111-8111-111111111111', 'joined') $$, '42501', null, 'nobody can add a line by hand'
);
set local role anon;
select throws_ok($$ select * from public.my_inbox() $$, '42501', null, 'a signed-out phone cannot');
reset role;

-- Taken off the event: no more lines, and the old ones are hidden.
select pg_temp.clear();
select pg_temp.does(ana, $$ update public.items set title = 'Big beach', updated_at = updated_at + 1 where id = '72222222-0000-4000-8000-000000000000' $$) from pg_temp.ids;
update public.people set deleted_at = 1 where id = 'cccccccc-0000-4000-8000-000000000000';
select is(pg_temp.list_of(cy), null, 'someone taken off sees nothing of the event') from pg_temp.ids;
reset role;

-- The list does not work: the notification must still go out.
select pg_temp.clear();
alter table private.inbox rename to inbox_gone;
delete from net.http_request_queue;
update private.trip_notices set sent_at = now() - interval '1 minute';
select pg_temp.does(ana, $$ update public.trips set notes = 'x', updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111' $$) from pg_temp.ids;
select is((select count(*) from net.http_request_queue), 1::bigint, 'a problem with the list does not stop the notification');
alter table private.inbox_gone rename to inbox;

select pg_temp.does(ana, $$ update public.trips set deleted_at = 5, updated_at = updated_at + 1 where id = '11111111-1111-4111-8111-111111111111' $$) from pg_temp.ids;
select is(pg_temp.list_of(ben), array['Ana C deleted'], 'a deleted event is one line') from pg_temp.ids;
select is((select event_id from public.my_inbox()), null, 'that opens nothing');
reset role;
insert into private.inbox (user_id, trip_id, by_user, what)
  select cy::uuid, '11111111-1111-4111-8111-111111111111', ana::uuid, 'joined' from pg_temp.ids;
select is(pg_temp.list_of(cy), null, 'someone taken off does not see it again when the event is deleted') from pg_temp.ids;
reset role;

select * from finish();
rollback;
