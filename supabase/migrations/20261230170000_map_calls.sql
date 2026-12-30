-- How many times a day each person asks Google Maps, through the server function
-- supabase/functions/maps. Google's own limit is for everyone together, so this
-- stops one person from using it all up.
-- In `private`, so the API cannot read it. It holds no places, only a number.

create table private.map_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default current_date,
  calls int not null default 1,
  primary key (user_id, day)
);
alter table private.map_calls enable row level security;

-- Counts one call. Returns 'ok', or 'too_many' after 200 in a day.
create function public.count_map_call()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to search for places' using errcode = '42501';
  end if;

  -- One step, so many calls at the same moment cannot pass the limit.
  insert into private.map_calls as c (user_id) values (me)
  on conflict (user_id, day) do update set calls = c.calls + 1 where c.calls < 200;
  if not found then
    return 'too_many';
  end if;

  delete from private.map_calls c where c.user_id = me and c.day < current_date;
  return 'ok';
end;
$$;

revoke execute on function public.count_map_call() from public, anon;
grant execute on function public.count_map_call() to authenticated;
