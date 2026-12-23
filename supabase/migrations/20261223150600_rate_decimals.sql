-- A trip can now use any currency for its totals. 1 VND is about €0.0000358,
-- so the rate * 1e6 needs decimals (35.839559): as a whole number the totals
-- are about 0.5% off, or worse. Same change as places.lat.
alter table public.expenses
  alter column rate_to_base_micros type double precision;
