begin;

-- New installations default to the artist-only rollout. The database operator
-- enables the full workspace on staging by updating this single private row.
create schema touraligner_release;
revoke all on schema touraligner_release from public, anon, authenticated;
grant usage on schema touraligner_release to anon, authenticated, service_role;
create table touraligner_release.settings (
  singleton boolean primary key default true check (singleton),
  workspace_open boolean not null default false
);
revoke all on touraligner_release.settings from public, anon, authenticated;
insert into touraligner_release.settings default values;

create function touraligner_release.full_workspace()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select workspace_open from touraligner_release.settings where singleton), false)
    or public.is_admin()
$$;
revoke all on function touraligner_release.full_workspace() from public;
grant execute on function touraligner_release.full_workspace() to anon, authenticated, service_role;

-- Use the invoking database role here. Auth provisioning and operator maintenance
-- run under separate trusted roles. The admin UI may suspend non-admin accounts.
create function touraligner_release.protect_profile_privileges()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.is_admin or new.is_suspended then raise insufficient_privilege; end if;
    elsif new.is_admin is distinct from old.is_admin
      or (new.is_suspended is distinct from old.is_suspended and not public.is_admin()) then
      raise insufficient_privilege;
    end if;
  end if;
  return new;
end
$$;
revoke all on function touraligner_release.protect_profile_privileges() from public;
create trigger protect_profile_privileges before insert or update on public.profiles
for each row execute function touraligner_release.protect_profile_privileges();

-- Restrictive policies also apply to embedded relationships and Realtime reads.
-- Existing ownership, publication and membership policies still apply to staff.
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
    'venue_unavailable_dates', 'venue_unavailable_series', 'venues'
  ] loop
    execute format('create policy workspace_release on public.%I as restrictive
      for all to anon, authenticated using ((select touraligner_release.full_workspace()))', relation);
  end loop;
end
$$;
create policy workspace_release on public.bands as restrictive for select to anon, authenticated
  using (page_published or user_id = (select auth.uid()) or (select touraligner_release.full_workspace()));
create policy workspace_release on public.profile_page_blocks as restrictive for all to anon, authenticated
  using (band_id is not null or (select touraligner_release.full_workspace()));
create policy workspace_release on public.studio_drafts as restrictive for all to anon, authenticated
  using (kind = 'artist' or (select touraligner_release.full_workspace()));
create policy workspace_release on storage.objects as restrictive for all to anon, authenticated
  using ((bucket_id <> 'event-covers' and (bucket_id <> 'studio-media' or split_part(name, '/', 1) = 'artist'))
    or (select touraligner_release.full_workspace()));

-- Studio publishing runs with definer permissions and checks studio_owner itself.
create or replace function public.studio_owner(k text, entity uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (k = 'artist' or touraligner_release.full_workspace()) and case k
    when 'artist' then exists (select from public.bands where id = entity and user_id = auth.uid() and is_active)
    when 'venue' then exists (select from public.venues where id = entity and claimed_by_user_id = auth.uid() and is_active)
    when 'event' then exists (
      select from public.events e join public.venues v on v.id = e.venue_id
      where e.id = entity and v.claimed_by_user_id = auth.uid() and v.is_active
    )
    else false end
$$;

-- Some booking/chat RPCs intentionally run as their owner. Limit the Data API
-- entry points available during the rollout before those functions can execute.
-- The artist page also reads bookings and venues; RLS filters those rows.
create function touraligner_release.check_api_access() returns void
language plpgsql stable set search_path = '' as $$
declare api_path text := trim(both '/' from current_setting('request.path', true));
begin
  if current_user not in ('anon','authenticated') then return; end if;
  if touraligner_release.full_workspace() then return; end if;
  if api_path = any(array[
    'profiles', 'bands', 'genres', 'band_genres', 'band_lyrics', 'band_show_dates',
    'profile_page_blocks', 'studio_drafts', 'artist_waitlist_entries', 'legal_documents',
    'legal_document_acceptances', 'bookings', 'venues',
    'rpc/create_studio_artist', 'rpc/write_studio', 'rpc/record_legal_document_acceptance'
  ]) then return; end if;
  raise insufficient_privilege using message = 'The workspace is unavailable.';
end
$$;
revoke all on function touraligner_release.check_api_access() from public;
grant execute on function touraligner_release.check_api_access() to anon, authenticated, service_role;

-- Avoid replacing another deployment's API hook.
do $$
begin
  if exists (
    select from pg_catalog.pg_db_role_setting s cross join lateral unnest(s.setconfig) setting
    where s.setrole in (0, 'authenticator'::regrole::oid)
      and s.setdatabase in (0, (select oid from pg_catalog.pg_database where datname = current_database()))
      and setting like 'pgrst.db_pre_request=%' and setting <> 'pgrst.db_pre_request='
  ) then raise exception 'An API pre-request hook is already configured.'; end if;
end
$$;
alter role authenticator set pgrst.db_pre_request = 'touraligner_release.check_api_access';
notify pgrst, 'reload config';
commit;
