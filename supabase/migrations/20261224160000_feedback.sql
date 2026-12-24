-- Messages from "Send feedback" in Settings.
-- In `private`, so the API cannot read them. Read them in the Supabase
-- dashboard: Table Editor, schema "private", table "feedback".

create table private.feedback (
  id bigint generated always as identity primary key,
  sent_at timestamptz not null default now(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- To write back.
  email text,
  message text not null check (char_length(message) between 1 and 1000),
  app_version text,
  phone text
);
create index feedback_user_idx on private.feedback (user_id, sent_at);
alter table private.feedback enable row level security;

-- Returns 'sent', or 'too_many' after 10 messages in a day.
create function public.send_feedback(message text, app_version text, phone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to send feedback' using errcode = '42501';
  end if;
  if (
    select count(*) from private.feedback f
    where f.user_id = me and f.sent_at > now() - interval '1 day'
  ) >= 10 then
    return 'too_many';
  end if;

  insert into private.feedback (user_id, email, message, app_version, phone)
  values (
    me,
    (select u.email from auth.users u where u.id = me),
    trim(send_feedback.message),
    left(send_feedback.app_version, 60),
    left(send_feedback.phone, 100)
  );
  return 'sent';
end;
$$;

revoke execute on function public.send_feedback(text, text, text) from public, anon;
grant execute on function public.send_feedback(text, text, text) to authenticated;
