-- How much space the photos of your events take, for Settings.
-- It runs as the person who asks, so the rule "members can see trip photos"
-- decides which files count.
create function public.my_photo_space()
returns table (photos integer, bytes bigint)
language sql
stable
set search_path = ''
as $$
  select count(*)::integer, coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'trip-photos';
$$;

revoke execute on function public.my_photo_space() from public, anon;
grant execute on function public.my_photo_space() to authenticated;
