-- Sync uploads with "insert, or update if the id is there" (a PostgREST
-- upsert). For that, Postgres also checks the READ rule on a brand-new row.
-- The trips read rule was "you are a member", but the owner only becomes a
-- member after the trip is saved (the add_owner trigger). So every new trip
-- was refused, and its people, items and expenses with it.
--
-- Now the owner can also read their trip. The owner is always a member
-- anyway, and the owner never changes (keep_owner), so nobody sees more.
drop policy "members can read" on public.trips;
create policy "members can read" on public.trips
  for select to authenticated
  using (private.is_trip_member(id) or owner_user_id = (select auth.uid()));
