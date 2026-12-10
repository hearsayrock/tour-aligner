create or replace function public.invite_artist_to_event(p_event_id uuid, p_band_id uuid, p_note text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_venue_id uuid;
begin
  select venue_id into v_venue_id
  from public.events
  where id = p_event_id and status in ('draft', 'active');

  if v_venue_id is null or not public.event_is_managed_by_user(p_event_id, (select auth.uid())) then
    raise exception 'You can only invite artists to a draft or active event you host.';
  end if;

  if exists (
    select 1 from public.private_chat_threads thread
    where thread.status = 'blocked'
      and (
        (thread.participant_one_kind = 'venue' and thread.participant_one_id = v_venue_id
         and thread.participant_two_kind = 'band' and thread.participant_two_id = p_band_id)
        or
        (thread.participant_one_kind = 'band' and thread.participant_one_id = p_band_id
         and thread.participant_two_kind = 'venue' and thread.participant_two_id = v_venue_id)
      )
  ) then
    raise exception 'Contact is blocked between these profiles.';
  end if;

  insert into public.event_artist_memberships as membership (
    event_id, band_id, status, source, invited_at, invitation_note
  )
  values (p_event_id, p_band_id, 'invited', 'invitation', now(), nullif(btrim(p_note), ''))
  on conflict (event_id, band_id) do update
    set status = excluded.status,
        source = excluded.source,
        invited_at = excluded.invited_at,
        invitation_note = excluded.invitation_note
    where membership.status in ('declined', 'removed');

  if not found then
    raise exception 'This artist already has an application, invitation, or spot on the bill.';
  end if;
end;
$$;

revoke all on function public.invite_artist_to_event(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.invite_artist_to_event(uuid, uuid, text) to authenticated;

drop function public.send_event_invitation(uuid, uuid, text, boolean);
drop function public.respond_to_event_invitation(uuid, uuid, uuid, timestamptz, text);
