-- The link of the group's shared Google Photos album, for everyone on the trip.
-- The app opens it only when it is a Google Photos link (lib/album.ts).
alter table public.trips add column album_url text;
