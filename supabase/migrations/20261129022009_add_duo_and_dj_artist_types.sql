-- Artists can also be a duo or a DJ. Existing rows are unaffected.
alter table public.bands drop constraint if exists bands_artist_type_check;
alter table public.bands
  add constraint bands_artist_type_check check (artist_type in ('solo', 'band', 'duo', 'dj'));
