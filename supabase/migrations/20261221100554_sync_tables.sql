-- Landfall sync tables: the shared copy of the phone's tables.
--
-- Same table and column names as the phone (db/schema), so sync can copy rows
-- one to one. Rules:
--   - Ids are made on the phone (UUID). Times are epoch ms (bigint), like the phone.
--   - No hard deletes: a row gets deleted_at, so the delete can sync.
--   - server_updated_at comes from the server clock. Sync asks for
--     "rows changed since X" with it, never with the phone's clock.
--   - Last write wins: an older change (updated_at) never overwrites a newer one.
--   - Only signed-in users get access, and RLS limits it to their trips.
--     Who is in a trip lives in trip_members, which only the server changes.
--   - people.is_self is not here: it means "this phone's user", so each phone
--     works it out from people.user_id.
--   - photos.uri, photos.asset_id and expenses.receipt_uri point to files on
--     the phone that made them. Sharing the files is a later step (Storage).


-- Helpers ---------------------------------------------------------------------

-- Functions the API must not reach live here, outside the exposed schemas.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Now, in epoch ms.
create function private.now_ms()
returns bigint
language sql
volatile
set search_path = ''
as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;


-- Tables ----------------------------------------------------------------------
-- Every synced table starts with the same 5 columns (db/schema/_base.ts plus
-- server_updated_at).

create table public.trips (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  title text not null,
  start_date date,
  end_date date,
  base_currency text not null default 'JPY',
  cover_image_uri text,
  notes text,
  owner_user_id uuid default auth.uid() references auth.users (id) on delete set null
);
create index trips_start_date_idx on public.trips (start_date);
create index trips_owner_idx on public.trips (owner_user_id);

-- Who can open a trip. Changed only by the server (join_trip, trip insert).
create table public.trip_members (
  trip_id uuid not null references public.trips (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_members_user_idx on public.trip_members (user_id);

create table public.people (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  display_name text not null,
  avatar_uri text,
  email text,
  invited_at bigint,
  user_id uuid references auth.users (id) on delete set null
);
create index people_trip_idx on public.people (trip_id);
create index people_user_idx on public.people (user_id);

create table public.segments (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  name text not null,
  country_code text,
  start_date date,
  end_date date,
  sort_order integer not null default 0
);
create index segments_trip_order_idx on public.segments (trip_id, sort_order);

create table public.places (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  name text not null,
  address text,
  lat integer, -- micro-degrees, like the phone
  lng integer,
  google_place_id text,
  timezone text,
  country_code text,
  is_wishlist boolean not null default false,
  notes text
);
create index places_trip_idx on public.places (trip_id);
create index places_wishlist_idx on public.places (trip_id, is_wishlist);

create table public.items (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  segment_id uuid references public.segments (id),
  kind text not null,
  title text not null,
  start_at bigint,
  end_at bigint,
  is_all_day boolean not null default false,
  from_place_id uuid references public.places (id),
  to_place_id uuid references public.places (id),
  sort_order integer not null default 0,
  details jsonb,
  notes text
);
create index items_trip_start_idx on public.items (trip_id, start_at, sort_order);
create index items_trip_kind_idx on public.items (trip_id, kind);
create index items_segment_idx on public.items (segment_id);
create index items_from_place_idx on public.items (from_place_id);
create index items_to_place_idx on public.items (to_place_id);

create table public.item_people (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  item_id uuid not null references public.items (id),
  person_id uuid not null references public.people (id)
);
-- Unique only among live rows, so a removed person can be added back.
create unique index item_people_unique on public.item_people (item_id, person_id)
  where deleted_at is null;
create index item_people_person_idx on public.item_people (person_id);

create table public.expenses (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  description text not null,
  category text,
  amount_minor bigint not null, -- minor units, never a float
  currency text not null,
  rate_to_base_micros bigint not null default 1000000,
  paid_by_person_id uuid not null references public.people (id),
  split_mode text not null default 'equal',
  spent_at bigint not null,
  item_id uuid references public.items (id),
  receipt_uri text,
  notes text
);
create index expenses_trip_spent_idx on public.expenses (trip_id, spent_at);
create index expenses_payer_idx on public.expenses (paid_by_person_id);
create index expenses_item_idx on public.expenses (item_id);

create table public.expense_shares (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  expense_id uuid not null references public.expenses (id),
  person_id uuid not null references public.people (id),
  share_amount_minor bigint not null,
  share_units integer not null default 1
);
create unique index expense_shares_unique on public.expense_shares (expense_id, person_id)
  where deleted_at is null;
create index expense_shares_person_idx on public.expense_shares (person_id);

create table public.photos (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  item_id uuid not null references public.items (id),
  asset_id text,
  uri text not null,
  title text,
  lat double precision,
  lng double precision,
  location_label text,
  taken_at bigint not null
);
create index photos_trip_idx on public.photos (trip_id);
create index photos_item_idx on public.photos (item_id, taken_at);

create table public.settlements (
  id uuid primary key,
  created_at bigint not null default private.now_ms(),
  updated_at bigint not null default private.now_ms(),
  deleted_at bigint,
  server_updated_at timestamptz not null default clock_timestamp(),
  trip_id uuid not null references public.trips (id),
  from_person_id uuid not null references public.people (id),
  to_person_id uuid not null references public.people (id),
  amount_minor bigint not null,
  currency text not null,
  paid_at bigint not null
);
create index settlements_trip_idx on public.settlements (trip_id);
create index settlements_from_idx on public.settlements (from_person_id);
create index settlements_to_idx on public.settlements (to_person_id);

-- Invite links. The token is the secret in the link.
create table public.trip_invites (
  token uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz
);
create index trip_invites_trip_idx on public.trip_invites (trip_id);
create index trip_invites_created_by_idx on public.trip_invites (created_by);


-- Membership checks -------------------------------------------------------------
-- security definer: they read the tables without RLS, so the rules below
-- do not call themselves in a loop.

create function private.is_trip_member(check_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members m
    where m.trip_id = check_trip_id and m.user_id = (select auth.uid())
  ) or exists (
    -- The owner, also in the moment before trip_members has the row.
    select 1 from public.trips t
    where t.id = check_trip_id and t.owner_user_id = (select auth.uid())
  );
$$;

create function private.expense_trip(check_expense_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select e.trip_id from public.expenses e where e.id = check_expense_id $$;

create function private.item_trip(check_item_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select i.trip_id from public.items i where i.id = check_item_id $$;


-- Triggers ----------------------------------------------------------------------

-- Before every insert and update on a synced table.
create function private.sync_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Last write wins: a change older than the saved row is ignored.
    if new.updated_at < old.updated_at then
      return null;
    end if;
    new.created_at := old.created_at;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

-- The owner never changes once set.
create function private.keep_trip_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.owner_user_id is not null then
    new.owner_user_id := old.owner_user_id;
  end if;
  return new;
end;
$$;

-- The owner becomes the trip's first member.
create function private.add_trip_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_user_id is not null then
    insert into public.trip_members (trip_id, user_id, role)
    values (new.id, new.owner_user_id, 'owner')
    on conflict (trip_id, user_id) do nothing;
  end if;
  return null;
end;
$$;

-- people.user_id says which account a person is. A user may only link a
-- person row to themselves (if it had no account) or unlink themselves.
-- The server itself (no signed-in user) may change it freely.
create function private.guard_person_user()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
     and auth.uid() is not null
     and not (
       (old.user_id is null and new.user_id = auth.uid())
       or (old.user_id = auth.uid() and new.user_id is null)
     ) then
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

create trigger keep_owner before update on public.trips
  for each row execute function private.keep_trip_owner();
create trigger add_owner after insert on public.trips
  for each row execute function private.add_trip_owner();
create trigger guard_user before update on public.people
  for each row execute function private.guard_person_user();

-- Same setup for all 10 synced tables: the sync trigger, a "changed since"
-- index, RLS on, and access for signed-in users only (no delete, no anon).
do $$
declare
  t text;
begin
  foreach t in array array[
    'trips', 'people', 'segments', 'places', 'items', 'item_people',
    'expenses', 'expense_shares', 'photos', 'settlements'
  ] loop
    execute format(
      'create trigger sync_row before insert or update on public.%I
         for each row execute function private.sync_row()', t);
    execute format(
      'create index %I on public.%I (server_updated_at)', t || '_server_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update on table public.%I to authenticated', t);
  end loop;
end;
$$;


-- RLS rules ---------------------------------------------------------------------

create policy "members can read" on public.trips
  for select to authenticated using (private.is_trip_member(id));
create policy "you own the trips you add" on public.trips
  for insert to authenticated with check (owner_user_id = (select auth.uid()));
create policy "members can change" on public.trips
  for update to authenticated
  using (private.is_trip_member(id)) with check (private.is_trip_member(id));

create policy "members can read" on public.people
  for select to authenticated using (private.is_trip_member(trip_id));
-- A new person is a typed name (no account) or yourself.
create policy "members can add" on public.people
  for insert to authenticated
  with check (
    private.is_trip_member(trip_id)
    and (user_id is null or user_id = (select auth.uid()))
  );
create policy "members can change" on public.people
  for update to authenticated
  using (private.is_trip_member(trip_id)) with check (private.is_trip_member(trip_id));

-- Tables with a trip_id column: members of that trip.
do $$
declare
  t text;
begin
  foreach t in array array['segments', 'places', 'items', 'expenses', 'photos', 'settlements'] loop
    execute format(
      'create policy "members can read" on public.%I
         for select to authenticated using (private.is_trip_member(trip_id))', t);
    execute format(
      'create policy "members can add" on public.%I
         for insert to authenticated with check (private.is_trip_member(trip_id))', t);
    execute format(
      'create policy "members can change" on public.%I
         for update to authenticated
         using (private.is_trip_member(trip_id)) with check (private.is_trip_member(trip_id))', t);
  end loop;
end;
$$;

-- Join tables: the trip comes from their parent row.
create policy "members can read" on public.item_people
  for select to authenticated using (private.is_trip_member(private.item_trip(item_id)));
create policy "members can add" on public.item_people
  for insert to authenticated with check (private.is_trip_member(private.item_trip(item_id)));
create policy "members can change" on public.item_people
  for update to authenticated
  using (private.is_trip_member(private.item_trip(item_id)))
  with check (private.is_trip_member(private.item_trip(item_id)));

create policy "members can read" on public.expense_shares
  for select to authenticated using (private.is_trip_member(private.expense_trip(expense_id)));
create policy "members can add" on public.expense_shares
  for insert to authenticated with check (private.is_trip_member(private.expense_trip(expense_id)));
create policy "members can change" on public.expense_shares
  for update to authenticated
  using (private.is_trip_member(private.expense_trip(expense_id)))
  with check (private.is_trip_member(private.expense_trip(expense_id)));

-- Members see who else is in the trip. Only the server adds or removes them.
alter table public.trip_members enable row level security;
revoke all on table public.trip_members from anon, authenticated;
grant select on table public.trip_members to authenticated;
create policy "members can read" on public.trip_members
  for select to authenticated using (private.is_trip_member(trip_id));

-- Members make invite links for their trip, and can cancel them.
alter table public.trip_invites enable row level security;
revoke all on table public.trip_invites from anon, authenticated;
grant select, insert on table public.trip_invites to authenticated;
grant update (revoked_at) on table public.trip_invites to authenticated;
create policy "members can read" on public.trip_invites
  for select to authenticated using (private.is_trip_member(trip_id));
create policy "members can add" on public.trip_invites
  for insert to authenticated
  with check (private.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy "members can cancel" on public.trip_invites
  for update to authenticated
  using (private.is_trip_member(trip_id)) with check (private.is_trip_member(trip_id));


-- Joining a trip ----------------------------------------------------------------

-- Called by the app when someone opens an invite link. Adds the signed-in
-- user to the trip and to its people (once), and returns the trip id.
-- my_person_id is the id the phone made for its own people row.
create function public.join_trip(invite_token uuid, my_person_id uuid, my_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  found_trip uuid;
begin
  if me is null then
    raise exception 'Sign in to join a trip' using errcode = '42501';
  end if;

  select i.trip_id into found_trip
  from public.trip_invites i
  where i.token = invite_token and i.revoked_at is null and i.expires_at > now();

  if found_trip is null then
    raise exception 'This invite link is not valid any more' using errcode = 'P0002';
  end if;

  insert into public.trip_members (trip_id, user_id)
  values (found_trip, me)
  on conflict (trip_id, user_id) do nothing;

  if not exists (
    select 1 from public.people p
    where p.trip_id = found_trip and p.user_id = me and p.deleted_at is null
  ) then
    insert into public.people (id, trip_id, display_name, email, user_id)
    values (
      my_person_id,
      found_trip,
      coalesce(nullif(trim(my_name), ''), auth.jwt() ->> 'email', 'Guest'),
      auth.jwt() ->> 'email',
      me
    );
  end if;

  return found_trip;
end;
$$;


-- Function access ---------------------------------------------------------------
-- Postgres lets everyone run a new function by default. Take that back.

revoke execute on all functions in schema private from public;
grant execute on function private.now_ms() to authenticated;
grant execute on function private.is_trip_member(uuid) to authenticated;
grant execute on function private.expense_trip(uuid) to authenticated;
grant execute on function private.item_trip(uuid) to authenticated;

revoke execute on function public.join_trip(uuid, uuid, text) from public, anon;
grant execute on function public.join_trip(uuid, uuid, text) to authenticated;
