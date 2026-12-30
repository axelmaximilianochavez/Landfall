-- How often each person asks the services behind our server functions
-- (supabase/functions). Their own limits are for everyone together, so this
-- stops one person from using them all up. It takes the place of map_calls.
-- In `private`, so the API cannot read it. It holds only a number, not what
-- was asked.

create table private.service_calls (
  user_id uuid not null references auth.users (id) on delete cascade,
  service text not null,
  -- The first day of the time that `calls` counts.
  since date not null,
  calls int not null default 1,
  primary key (user_id, service)
);
alter table private.service_calls enable row level security;

-- Counts one call. Returns 'ok', or 'too_many' at the limit.
create function public.count_call(service text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  most int;
  start date;
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  case count_call.service
    when 'maps' then most := 200; start := current_date;
    -- About 200 lookups a month are free, for everyone together.
    when 'flights' then most := 50; start := date_trunc('month', current_date);
    else raise exception 'Unknown service' using errcode = '22023';
  end case;

  -- One step, so many calls at the same moment cannot pass the limit.
  insert into private.service_calls as c (user_id, service, since)
  values (me, count_call.service, start)
  on conflict on constraint service_calls_pkey do update
    set calls = case when c.since < start then 1 else c.calls + 1 end, since = start
    where c.since < start or c.calls < most;
  return case when found then 'ok' else 'too_many' end;
end;
$$;

revoke execute on function public.count_call(text) from public, anon;
grant execute on function public.count_call(text) to authenticated;

drop function public.count_map_call();
drop table private.map_calls;
