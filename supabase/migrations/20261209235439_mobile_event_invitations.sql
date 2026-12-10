create function public.send_event_invitation(p_event_id uuid, p_band_id uuid, p_note text, p_first_invite_only boolean)
returns text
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
    where not p_first_invite_only and membership.status in ('declined', 'removed');

  if found then
    return 'invited';
  end if;

  -- A phone retry can arrive after the artist has already answered. It may
  -- observe the outcome, but only an explicit web re-invite can reopen it.
  if p_first_invite_only then
    return (select status from public.event_artist_memberships
            where event_id = p_event_id and band_id = p_band_id and source = 'invitation');
  else
    raise exception 'This artist already has an application, invitation, or spot on the bill.';
  end if;
end;
$$;

revoke all on function public.send_event_invitation(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.send_event_invitation(uuid, uuid, text, boolean) to authenticated;

-- Existing website callers retain the deliberate re-invitation transition.
create or replace function public.invite_artist_to_event(p_event_id uuid, p_band_id uuid, p_note text)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.send_event_invitation(p_event_id, p_band_id, p_note, false);
end;
$$;

create function public.respond_to_event_invitation(
  p_event_id uuid, p_band_id uuid, p_membership_id uuid, p_invited_at timestamptz, p_response text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  member public.event_artist_memberships%rowtype;
begin
  if p_response is null or p_response not in ('accepted', 'declined') then
    raise exception 'Choose an invitation response.';
  end if;

  -- Own the selected artist and lock this invitation generation through the
  -- original response RPC and its booking and Backstage side effects.
  select m.* into member from public.event_artist_memberships m
  join public.bands b on b.id = m.band_id
  where m.id = p_membership_id and m.event_id = p_event_id and m.band_id = p_band_id
    and b.is_active and b.user_id = (select auth.uid())
  for update of m;

  if not found or member.invited_at is distinct from p_invited_at then
    raise exception 'This invitation changed. Open it again.';
  end if;
  if member.status = p_response then return; end if;
  if member.status <> 'invited' then
    raise exception 'This invitation has already been answered.';
  end if;
  if p_response = 'accepted' then
    perform public.accept_event_invite(member.id);
  else
    perform public.decline_event_invite(member.id);
  end if;
end;
$$;

revoke all on function public.respond_to_event_invitation(uuid, uuid, uuid, timestamptz, text) from public, anon;
grant execute on function public.respond_to_event_invitation(uuid, uuid, uuid, timestamptz, text) to authenticated;
