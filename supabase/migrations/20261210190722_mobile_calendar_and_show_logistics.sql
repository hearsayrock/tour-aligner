begin;

-- Both writers take the same transaction lock before checking the opposite table.
create function public.guard_venue_calendar_day() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  day date;
begin
  if tg_table_name = 'events' then day := new.event_date;
  else day := new.unavailable_date;
  end if;
  perform pg_advisory_xact_lock(hashtext(new.venue_id::text), day - date '2000-01-01');
  if tg_table_name = 'events' then
    if exists(select from public.venue_unavailable_dates where venue_id = new.venue_id and unavailable_date = day) then
      raise exception 'This date is marked unavailable.';
    end if;
  elsif exists(select from public.events where venue_id = new.venue_id and event_date = day)
     or exists(select from public.bookings where venue_id = new.venue_id and show_date = day
               and status in ('confirmed', 'cancellation_requested')) then
    raise exception 'This date already has a show or booking.';
  end if;
  return new;
end $$;

create trigger check_event_calendar_day before insert or update of venue_id, event_date on public.events
for each row execute function public.guard_venue_calendar_day();
create trigger check_unavailable_calendar_day before insert or update of venue_id, unavailable_date on public.venue_unavailable_dates
for each row execute function public.guard_venue_calendar_day();

create function public.read_show_logistics(p_event_id uuid, p_profile_kind text, p_profile_id uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(to_jsonb(l) - 'event_id', '{}'::jsonb)
  from public.events e left join public.event_logistics l on l.event_id = e.id
  where e.id = p_event_id and (
    (p_profile_kind = 'venue' and e.venue_id = p_profile_id and exists (
      select from public.venues v where v.id = p_profile_id and v.is_active and v.claimed_by_user_id = auth.uid()
    )) or (p_profile_kind = 'band' and exists (
      select from public.event_artist_memberships m join public.bands b on b.id = m.band_id
      where m.event_id = e.id and b.id = p_profile_id and b.is_active and b.user_id = auth.uid()
        and m.status in ('invited', 'accepted', 'removal_requested')
    ))
  );
$$;

create function public.save_show_logistics(p_event_id uuid, p_venue_id uuid, p_fields jsonb)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  event_slug text;
  original public.event_logistics;
  changed public.event_logistics;
  patch jsonb;
begin
  select e.slug into event_slug from public.events e join public.venues v on e.venue_id = v.id
    where e.id = p_event_id and v.id = p_venue_id and v.claimed_by_user_id = auth.uid() and v.is_active;
  if not found then raise exception 'Only the host venue can edit logistics.'; end if;
  if jsonb_typeof(p_fields) is distinct from 'object' then raise exception 'Check the logistics fields.'; end if;
  if exists(select from jsonb_each(p_fields) where key not in
    ('load_in','soundcheck','set_times','parking_access','backline','artist_should_bring','notes')
    or jsonb_typeof(value) not in ('string','null')) then raise exception 'Check the logistics fields.'; end if;
  select jsonb_object_agg(key, nullif(btrim(value), '')) into patch from jsonb_each_text(p_fields);

  -- Serialize first saves as well as later patches. Only edited fields are merged.
  perform pg_advisory_xact_lock(hashtextextended('show-logistics:' || p_event_id::text, 0));
  select * into original from public.event_logistics where event_id = p_event_id;
  original.event_id := p_event_id;
  changed := jsonb_populate_record(original, coalesce(patch, '{}'::jsonb));
  if changed is distinct from original then
    insert into public.event_logistics select (changed).*
    on conflict (event_id) do update set load_in = excluded.load_in, soundcheck = excluded.soundcheck,
      set_times = excluded.set_times, parking_access = excluded.parking_access, backline = excluded.backline,
      artist_should_bring = excluded.artist_should_bring, notes = excluded.notes;
    insert into public.backstage_messages(event_id, sender_user_id, sender_kind, body)
      values (p_event_id, auth.uid(), 'system', 'Venue updated the pinned logistics.');
  end if;
  return event_slug;
end $$;

revoke all on function public.read_show_logistics(uuid,text,uuid), public.save_show_logistics(uuid,uuid,jsonb) from public, anon;
grant execute on function public.read_show_logistics(uuid,text,uuid), public.save_show_logistics(uuid,uuid,jsonb) to authenticated;
commit;
