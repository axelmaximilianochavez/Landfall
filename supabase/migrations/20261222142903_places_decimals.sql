-- The phone saves a place's map position in degrees, with decimals (38.7139),
-- but these columns only took whole numbers. So every place was refused, and
-- the stays, their people and their photos with it. Same type as photos.lat.
alter table public.places
  alter column lat type double precision,
  alter column lng type double precision;
