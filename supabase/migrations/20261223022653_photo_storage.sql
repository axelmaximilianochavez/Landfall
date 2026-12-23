-- Photo files, so friends can see them.
--
-- The phone shrinks a picture and uploads it to the private bucket
-- "trip-photos", as <trip id>/<file id>.jpg. Then it saves that name in
-- storage_path, and sync tells the other phones.
-- photos.uri, photos.asset_id and expenses.receipt_uri only mean something on
-- the phone that made them, so new versions of the app do not send them.

alter table public.photos add column storage_path text;
alter table public.photos alter column uri set default '';
alter table public.expenses add column storage_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', false, 2097152, array['image/jpeg']);

-- The trip a file belongs to, or null if the name is not one of ours.
create function private.photo_trip(file_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when file_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$'
    then split_part(file_name, '/', 1)::uuid
  end;
$$;

-- Room for one more: 300 photos in a trip, 900 MB in all. Over 1 GB the free
-- plan can block the whole project, trips too, so stop before that.
create function private.photo_room(check_trip_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) filter (where o.name like check_trip_id::text || '/%') < 300
    and coalesce(sum((o.metadata ->> 'size')::bigint), 0) < 900000000
  from storage.objects o
  where o.bucket_id = 'trip-photos';
$$;

create policy "members can see trip photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'trip-photos' and private.is_trip_member(private.photo_trip(name)));
create policy "members can add trip photos" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'trip-photos'
    and private.is_trip_member(private.photo_trip(name))
    and private.photo_room(private.photo_trip(name))
  );
create policy "members can remove trip photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'trip-photos' and private.is_trip_member(private.photo_trip(name)));
