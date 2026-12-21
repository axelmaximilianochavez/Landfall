-- Sync uploads rows with "insert, or update if the id is there" (a PostgREST
-- upsert). Postgres checks the INSERT rule even when the row is there and only
-- gets updated. So a member who edits a trip they do not own, or a person row
-- linked to another account, was refused.
--
-- Now these two INSERT rules also accept a row that is already there. That is
-- safe: such a row can only be updated, and the UPDATE rules and the triggers
-- (keep_owner, guard_user) still decide what may change. A new trip must still
-- be yours, and a new person must still be a typed name or yourself.

create function private.trip_exists(check_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.trips t where t.id = check_id) $$;

create function private.person_exists(check_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select exists (select 1 from public.people p where p.id = check_id) $$;

revoke execute on function private.trip_exists(uuid) from public;
revoke execute on function private.person_exists(uuid) from public;
grant execute on function private.trip_exists(uuid) to authenticated;
grant execute on function private.person_exists(uuid) to authenticated;

drop policy "you own the trips you add" on public.trips;
create policy "you own the trips you add" on public.trips
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()) or private.trip_exists(id));

drop policy "members can add" on public.people;
create policy "members can add" on public.people
  for insert to authenticated
  with check (
    private.is_trip_member(trip_id)
    and (user_id is null or user_id = (select auth.uid()) or private.person_exists(id))
  );
