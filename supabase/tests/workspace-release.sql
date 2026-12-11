-- Exercise both release modes on a local or staging database. All fixtures roll back.
begin;
select set_config('test.release_artist', gen_random_uuid()::text, true),
       set_config('test.release_admin', gen_random_uuid()::text, true),
       set_config('test.release_venue', gen_random_uuid()::text, true);
insert into auth.users (id, email)
select id::uuid, id || '@example.invalid' from (values
  (current_setting('test.release_artist')), (current_setting('test.release_admin'))
) as fixture(id);
update public.profiles set is_admin = true where id = current_setting('test.release_admin')::uuid;
insert into public.venues (id, name, slug, location_city, location_state, claimed_by_user_id)
values (current_setting('test.release_venue')::uuid, 'Release fixture', current_setting('test.release_venue'),
  'Reno', 'NV', current_setting('test.release_artist')::uuid);
update touraligner_release.settings set workspace_open = false;

set local role anon;
select set_config('request.path', '/bands', true);
select touraligner_release.check_api_access();
do $$
begin
  if exists (select from public.venues where id = current_setting('test.release_venue')::uuid) then
    raise exception 'Venue visible to public visitor'; end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.release_artist'), true);
update public.profiles set full_name = 'Artist fixture' where id = auth.uid();
do $$
begin
  if not exists (select from public.profiles where id = auth.uid() and full_name = 'Artist fixture')
    then raise exception 'Normal profile edit failed'; end if;
  if public.studio_owner('venue', current_setting('test.release_venue')::uuid)
    then raise exception 'Venue editing available in the artist-only release'; end if;
  perform set_config('request.path', '/rpc/write_studio', true);
  perform touraligner_release.check_api_access();
  perform set_config('request.path', '/rpc/search_artist_directory', true);
  begin
    perform touraligner_release.check_api_access();
    raise exception 'Workspace RPC available in the artist-only release';
  exception when insufficient_privilege then null; end;
  -- Exercising the staff suspension control as an ordinary user must be denied.
  begin
    update public.profiles set is_suspended = true where id = auth.uid();
    raise exception 'Staff account field was editable';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub', current_setting('test.release_admin'), true);
select touraligner_release.check_api_access();
do $$
begin
  if not exists (select from public.venues where id = current_setting('test.release_venue')::uuid)
    then raise exception 'Admin cannot view venue'; end if;
end $$;
reset role;

update touraligner_release.settings set workspace_open = true;
set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.release_artist'), true);
select touraligner_release.check_api_access();
do $$
begin
  if not public.studio_owner('venue', current_setting('test.release_venue')::uuid)
    then raise exception 'Staging venue owner lost access'; end if;
end $$;
reset role;
rollback;
