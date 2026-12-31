-- How much one person can save in a day: 5 MB, about 8,000 normal changes.
-- The access rules decide whose rows you can write, not how many. Without
-- this, one signed-in person with a script can fill the free database
-- (500 MB), and then nobody can save.
-- In `private`, so the API cannot read it. It holds only a number.
-- TODO before production: check this number (docs/before-production.md).

create table private.saved_today (
  user_id uuid primary key references auth.users (id) on delete cascade,
  day date not null,
  bytes bigint not null
);
alter table private.saved_today enable row level security;

-- After each insert or update: adds the size of its rows to the person's day,
-- and refuses all of it over the limit. The app keeps them and tries again.
create function private.count_saved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  added bigint;
  total bigint;
begin
  -- Not a person, or Delete account, which must always work.
  if me is null or current_setting('landfall.erasing', true) = 'on' then
    return null;
  end if;
  -- 250: the space a row takes besides its text, so empty rows count too.
  select sum(octet_length(r::text) + 250) into added from new_rows r;
  if added is null then
    return null;
  end if;

  -- One step, so many calls at the same moment cannot pass the limit.
  insert into private.saved_today as s (user_id, day, bytes)
  values (me, current_date, added)
  on conflict (user_id) do update
    set bytes = case when s.day < excluded.day then 0 else s.bytes end + excluded.bytes, day = excluded.day
  returning s.bytes into total;
  if total > 5000000 then
    raise exception 'Too much saved today. Try again tomorrow.';
  end if;
  return null;
end;
$$;
revoke execute on function private.count_saved() from public, anon, authenticated;

-- Every table a person can write to. Two triggers each: Postgres allows one
-- event per trigger here, and an upsert can do both.
do $$
declare
  t text;
begin
  foreach t in array array[
    'trips', 'people', 'segments', 'places', 'items', 'item_people',
    'expenses', 'expense_shares', 'photos', 'settlements', 'trip_invites'
  ] loop
    execute format(
      'create trigger count_added after insert on public.%I
         referencing new table as new_rows
         for each statement execute function private.count_saved()', t);
    execute format(
      'create trigger count_changed after update on public.%I
         referencing new table as new_rows
         for each statement execute function private.count_saved()', t);
  end loop;
end;
$$;

create or replace function public.delete_my_account()
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;
  -- For private.count_saved. Ends with this call.
  perform set_config('landfall.erasing', 'on', true);
  return private.erase_account(auth.uid());
end;
$$;
