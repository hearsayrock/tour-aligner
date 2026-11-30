-- Lossy: duo and DJ artists become 'band', because the old rule only allows solo and band.
-- Unpublished studio drafts that chose duo or dj would fail to publish after this.
update public.bands set artist_type = 'band' where artist_type in ('duo', 'dj');
alter table public.bands drop constraint if exists bands_artist_type_check;
alter table public.bands
  add constraint bands_artist_type_check check (artist_type in ('solo', 'band'));
