begin;
-- Reopens the previous API permissions, including the original profile update
-- rules. No artist, venue, event, booking or message rows are changed.
alter role authenticator reset pgrst.db_pre_request;
notify pgrst, 'reload config';

create or replace function public.studio_owner(k text, entity uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and case k
    when 'artist' then exists (select from public.bands where id = entity and user_id = auth.uid() and is_active)
    when 'venue' then exists (select from public.venues where id = entity and claimed_by_user_id = auth.uid() and is_active)
    when 'event' then exists (
      select from public.events e join public.venues v on v.id = e.venue_id
      where e.id = entity and v.claimed_by_user_id = auth.uid() and v.is_active
    )
    else false end
$$;

do $$
declare relation text;
begin
  foreach relation in array array[
    'artist_follows', 'backstage_messages', 'backstage_read_states',
    'booking_inquiries', 'bookings', 'contact_messages',
    'contact_threads', 'event_artist_memberships', 'event_genres',
    'event_logistics', 'event_series', 'events',
    'private_chat_messages', 'private_chat_send_receipts', 'private_chat_threads',
    'venue_booking_dates', 'venue_claims', 'venue_genres',
    'venue_unavailable_dates', 'venue_unavailable_series', 'venues',
    'bands', 'profile_page_blocks', 'studio_drafts'
  ] loop
    execute format('drop policy workspace_release on public.%I', relation);
  end loop;
end
$$;
drop policy workspace_release on storage.objects;
drop trigger protect_profile_privileges on public.profiles;
drop function touraligner_release.protect_profile_privileges();
drop function touraligner_release.check_api_access();
drop function touraligner_release.full_workspace();
drop table touraligner_release.settings;
drop schema touraligner_release;
commit;
