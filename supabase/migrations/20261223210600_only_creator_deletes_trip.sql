-- Only the person who created a trip can delete it, or bring it back.
-- The app hides the option, and this stops an older app version too.

create function private.guard_trip_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- The server itself (no signed-in user) may still do it.
  if auth.uid() <> old.owner_user_id then
    new.deleted_at := old.deleted_at;
    -- Newer than that phone's copy, so its next sync puts the trip right.
    new.updated_at := new.updated_at + 1;
  end if;
  return new;
end;
$$;

-- Runs after sync_row (triggers go in name order), so older changes are already dropped.
create trigger trip_delete before update on public.trips
  for each row when (new.deleted_at is distinct from old.deleted_at)
  execute function private.guard_trip_delete();
