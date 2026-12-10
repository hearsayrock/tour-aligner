-- Both clients use the existing membership, private chat and booking ledger.
create function public.submit_event_application(p_event_id uuid, p_band_id uuid, p_note text)
returns table (event_slug text, membership_status text)
language plpgsql set search_path = '' as $$
declare
  show public.events%rowtype;
  member public.event_artist_memberships%rowtype;
  note text := btrim(coalesce(p_note, ''));
  body text;
  chat jsonb;
begin
  if not exists (select 1 from public.bands where id = p_band_id and is_active and user_id = auth.uid()) then
    raise exception 'Choose an artist profile you manage.';
  end if;
  select * into show from public.events where id = p_event_id;
  if not found then raise exception 'Event not found.'; end if;

  select * into member from public.event_artist_memberships where event_id = p_event_id and band_id = p_band_id;
  if not found then
    if not show.is_public or not show.is_accepting_artists or show.status not in ('draft','active') then
      raise exception 'This event is not accepting applications.';
    end if;
    if note = '' then raise exception 'Add an application note.'; end if;

    -- The unique event/artist pair reserves the application before sending.
    -- A private chat error rolls back this insert in the same transaction.
    insert into public.event_artist_memberships(event_id, band_id, status, source, application_note, applied_at)
      values (p_event_id, p_band_id, 'applied', 'application', note, now())
      on conflict (event_id, band_id) do nothing returning * into member;
    if found then
      body := 'Application for ' || show.title || E'\n\n' || note;
      chat := public.request_private_chat('band', p_band_id, 'venue', show.venue_id, body);
      case chat->>'action'
        when 'existing' then
          perform public.send_private_chat_message((chat->>'thread_id')::uuid, 'band', p_band_id, body);
        when 'incoming_pending' then
          raise exception 'A private chat request from this profile is waiting in Chats. Respond there before continuing.';
        when 'created', 'reopened' then null;
        else raise exception 'Unable to start the private chat.';
      end case;
    else
      select * into member from public.event_artist_memberships where event_id = p_event_id and band_id = p_band_id;
    end if;
  end if;
  if member.source is distinct from 'application' then
    raise exception 'This artist already has a membership for this event.';
  end if;
  return query select show.slug, member.status;
end;
$$;

create function public.review_event_application(
  p_event_id uuid, p_venue_id uuid, p_membership_id uuid, p_response text, p_note text default null
) returns text language plpgsql set search_path = '' as $$
declare
  member public.event_artist_memberships%rowtype;
  event_slug text;
  artist_name text;
  message text;
begin
  if p_response is null or p_response not in ('accepted','declined') then
    raise exception 'Choose an application decision.';
  end if;
  select e.slug into event_slug from public.events e join public.venues v on v.id = e.venue_id
    where e.id = p_event_id and v.id = p_venue_id and v.is_active and v.claimed_by_user_id = auth.uid();
  if not found then raise exception 'Choose the venue that hosts this event.'; end if;

  select * into member from public.event_artist_memberships
    where id = p_membership_id and event_id = p_event_id and source = 'application' for update;
  if not found then raise exception 'Application not found.'; end if;
  if member.status = p_response then return event_slug; end if;
  if member.status <> 'applied' then raise exception 'This application has already been reviewed.'; end if;

  update public.event_artist_memberships set status = p_response,
    accepted_at = case when p_response = 'accepted' then now() else accepted_at end,
    declined_at = case when p_response = 'declined' then now() else declined_at end
    where id = member.id;
  select name into artist_name from public.bands where id = member.band_id;
  message := case when p_response = 'accepted' then coalesce(artist_name, 'Artist') || ' joined Backstage.'
    else 'Venue declined ' || coalesce(artist_name, 'this artist') || ' for this event.' end;
  if nullif(btrim(p_note), '') is not null then message := message || ' Note: ' || btrim(p_note); end if;
  insert into public.backstage_messages(event_id, sender_user_id, sender_kind, body)
    values (p_event_id, auth.uid(), 'system', message);
  return event_slug;
end;
$$;

revoke all on function public.submit_event_application(uuid, uuid, text) from public, anon;
revoke all on function public.review_event_application(uuid, uuid, uuid, text, text) from public, anon;
grant execute on function public.submit_event_application(uuid, uuid, text) to authenticated;
grant execute on function public.review_event_application(uuid, uuid, uuid, text, text) to authenticated;
