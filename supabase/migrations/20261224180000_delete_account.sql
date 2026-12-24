-- "Delete account" on the Account page.
-- An event only you are in is erased. An event you share stays for the
-- others: with your name, but without your account, email and picture. If you
-- created it, the friend who joined first takes your place.

-- As before, but the server itself (no signed-in user) may change the owner.
create or replace function private.keep_trip_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.owner_user_id is not null and auth.uid() is not null then
    new.owner_user_id := old.owner_user_id;
  end if;
  return new;
end;
$$;

-- Erases one account. Only the Storage API can remove files, so while there
-- are photo files to remove, it changes nothing and returns their names.
-- Remove them and call it again. When it returns none, the account is gone.
-- For someone who writes to us, in the SQL editor:
--   select private.erase_account('<user id>');
create function private.erase_account(who uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  alone uuid[];
  files text[];
  part text;
begin
  -- Events nobody else has joined.
  alone := array(
    select t.id from public.trips t
    where (
      t.owner_user_id = who
      or exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = who)
    ) and not exists (
      select 1 from public.trip_members m where m.trip_id = t.id and m.user_id <> who
    )
  );

  files := array(
    select o.name from storage.objects o
    where o.bucket_id = 'trip-photos' and private.photo_trip(o.name) = any (alone)
    limit 500
  );
  if cardinality(files) > 0 then
    return files;
  end if;

  -- From here it is the server's own change: no lock stops it, and friends
  -- get no message about it.
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);

  -- A newer updated_at, so the friends' phones download these changes.
  with given as (
    update public.trips t
    set owner_user_id = (
          select m.user_id from public.trip_members m
          where m.trip_id = t.id and m.user_id <> who
          -- Not someone who was taken off the event, if there is another.
          order by exists (
            select 1 from public.people p
            where p.trip_id = t.id and p.user_id = m.user_id and p.deleted_at is null
          ) desc, m.joined_at, m.user_id
          limit 1
        ),
        updated_at = greatest(private.now_ms(), t.updated_at + 1)
    where t.owner_user_id = who and t.id <> all (alone)
    returning t.id, t.owner_user_id
  )
  update public.trip_members m set role = 'owner'
  from given g
  where m.trip_id = g.id and m.user_id = g.owner_user_id;

  update public.people p
  set user_id = null,
      email = null,
      avatar_uri = null,
      updated_at = greatest(private.now_ms(), p.updated_at + 1)
  where p.user_id = who and p.trip_id <> all (alone);

  delete from public.expense_shares s using public.expenses e
  where e.id = s.expense_id and e.trip_id = any (alone);
  delete from public.item_people s using public.items i
  where i.id = s.item_id and i.trip_id = any (alone);
  foreach part in array array[
    'settlements', 'expenses', 'photos', 'items', 'places', 'segments', 'people', 'trip_invites', 'trip_members'
  ] loop
    execute format('delete from public.%I where trip_id = any ($1)', part) using alone;
  end loop;
  delete from public.trips t where t.id = any (alone);

  -- Takes the rest with it: sign-ins, phones for messages, feedback, invites
  -- and memberships.
  delete from auth.users u where u.id = who;
  return '{}';
end;
$$;

-- For the app: your own account. Answers like private.erase_account.
create function public.delete_my_account()
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to delete your account' using errcode = '42501';
  end if;
  return private.erase_account(auth.uid());
end;
$$;

revoke execute on function private.erase_account(uuid) from public, anon, authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
