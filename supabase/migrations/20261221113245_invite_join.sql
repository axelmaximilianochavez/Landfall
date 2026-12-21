-- Invite links, part 2.

-- What an invite link shows before you join: the trip's title, dates and the
-- people on it (name, and whether they have an account). Anyone signed in with
-- a valid link sees this much, and nothing else, so they can decide to join.
create function public.invite_preview(invite_token uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  found_trip uuid;
  preview json;
begin
  if auth.uid() is null then
    raise exception 'Sign in to open an invite' using errcode = '42501';
  end if;

  select i.trip_id into found_trip
  from public.trip_invites i
  where i.token = invite_token and i.revoked_at is null and i.expires_at > now();

  select json_build_object(
    'trip_id', t.id,
    'title', t.title,
    'start_date', t.start_date,
    'end_date', t.end_date,
    'people', coalesce(
      (select json_agg(
         json_build_object('id', p.id, 'name', p.display_name, 'linked', p.user_id is not null)
         order by p.created_at, p.id)
       from public.people p
       where p.trip_id = t.id and p.deleted_at is null),
      '[]'::json
    )
  ) into preview
  from public.trips t
  where t.id = found_trip and t.deleted_at is null;

  if preview is null then
    raise exception 'This invite link is not valid any more' using errcode = 'P0002';
  end if;
  return preview;
end;
$$;

revoke execute on function public.invite_preview(uuid) from public, anon;
grant execute on function public.invite_preview(uuid) to authenticated;


-- join_trip can now link you to a person already on the trip: a typed name
-- with no account, picked as "that's me". Then the trip does not get a second
-- you, and what was logged for that name stays yours. Without a pick, or when
-- that person already has an account, a new person row is made, as before.
drop function public.join_trip(uuid, uuid, text);

create function public.join_trip(
  invite_token uuid,
  my_person_id uuid,
  my_name text,
  claim_person_id uuid default null
)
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
    -- A newer updated_at, so phones that have this row download the change.
    update public.people p
    set user_id = me,
        email = coalesce(p.email, auth.jwt() ->> 'email'),
        updated_at = greatest(private.now_ms(), p.updated_at + 1)
    where p.id = claim_person_id
      and p.trip_id = found_trip
      and p.user_id is null
      and p.deleted_at is null;

    if not found then
      insert into public.people (id, trip_id, display_name, email, user_id)
      values (
        my_person_id,
        found_trip,
        coalesce(nullif(trim(my_name), ''), auth.jwt() ->> 'email', 'Guest'),
        auth.jwt() ->> 'email',
        me
      );
    end if;
  end if;

  return found_trip;
end;
$$;

revoke execute on function public.join_trip(uuid, uuid, text, uuid) from public, anon;
grant execute on function public.join_trip(uuid, uuid, text, uuid) to authenticated;
