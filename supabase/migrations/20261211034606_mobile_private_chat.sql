-- Keep retry receipts private. Each receipt commits in the same transaction as its message.
create table public.private_chat_send_receipts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  input_hash bytea not null,
  thread_id uuid not null references public.private_chat_threads(id) on delete cascade,
  primary key (user_id, request_id)
);
alter table public.private_chat_send_receipts enable row level security;
revoke all on public.private_chat_send_receipts from public, anon, authenticated;

create function public.send_mobile_private_chat(
  p_actor_kind text, p_actor_id uuid, p_body text, p_request_id uuid,
  p_thread_id uuid default null, p_target_kind text default null, p_target_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  content text := btrim(coalesce(p_body, ''));
  fingerprint bytea := sha256(convert_to(jsonb_build_array(
    p_actor_kind, p_actor_id, p_thread_id, p_target_kind, p_target_id, content
  )::text, 'UTF8'));
  receipt public.private_chat_send_receipts%rowtype;
  destination uuid := p_thread_id;
  result jsonb;
begin
  if actor is null or public.private_chat_profile_owner(p_actor_kind, p_actor_id) is distinct from actor then
    raise exception 'Choose a profile you manage.';
  end if;
  if p_request_id is null or content = '' then raise exception 'Add a message and try again.'; end if;
  if (destination is null and (p_target_kind is null or p_target_id is null))
    or (destination is not null and (p_target_kind is not null or p_target_id is not null)) then
    raise exception 'Choose a chat or a profile.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(actor::text || p_request_id::text, 0));
  select * into receipt from public.private_chat_send_receipts where user_id = actor and request_id = p_request_id;
  if found then
    if receipt.input_hash <> fingerprint then raise exception 'This send was already used for another message.'; end if;
    return receipt.thread_id;
  end if;

  if destination is null then
    result := public.request_private_chat(p_actor_kind, p_actor_id, p_target_kind, p_target_id, content);
    destination := (result->>'thread_id')::uuid;
    if result->>'action' = 'incoming_pending' then raise exception 'Review the incoming request in Chats before sending.'; end if;
  end if;
  if p_thread_id is not null or result->>'action' = 'existing' then
    perform public.send_private_chat_message(destination, p_actor_kind, p_actor_id, content);
  end if;
  insert into public.private_chat_send_receipts(user_id, request_id, input_hash, thread_id)
    values (actor, p_request_id, fingerprint, destination);
  return destination;
end;
$$;

create function public.review_mobile_private_chat(
  p_thread_id uuid, p_actor_kind text, p_actor_id uuid, p_request_at timestamptz,
  p_action text, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  thread public.private_chat_threads%rowtype;
begin
  if auth.uid() is null or public.private_chat_profile_owner(p_actor_kind, p_actor_id) is distinct from auth.uid() then
    raise exception 'Choose a profile you manage.';
  end if;
  select * into thread from public.private_chat_threads where id = p_thread_id
    and ((participant_one_kind = p_actor_kind and participant_one_id = p_actor_id)
      or (participant_two_kind = p_actor_kind and participant_two_id = p_actor_id)) for update;
  if not found or thread.status <> 'pending' or thread.last_message_at is distinct from p_request_at then
    raise exception 'This request changed. Reopen the chat to review it.';
  end if;
  if p_action is null then raise exception 'Choose a response.'; end if;
  perform public.respond_to_private_chat_request(p_thread_id, p_actor_kind, p_actor_id, p_action, p_note);
end;
$$;

create function public.read_private_chat_message(p_thread_id uuid, p_actor_kind text, p_actor_id uuid, p_message_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  seen timestamptz;
  slot_one boolean;
begin
  if auth.uid() is null or public.private_chat_profile_owner(p_actor_kind, p_actor_id) is distinct from auth.uid() then
    raise exception 'Choose a profile you manage.';
  end if;
  select m.created_at, t.participant_one_kind = p_actor_kind and t.participant_one_id = p_actor_id
    into seen, slot_one from public.private_chat_messages m join public.private_chat_threads t on t.id = m.thread_id
    where m.id = p_message_id and t.id = p_thread_id and
      ((t.participant_one_kind = p_actor_kind and t.participant_one_id = p_actor_id)
      or (t.participant_two_kind = p_actor_kind and t.participant_two_id = p_actor_id));
  if not found then raise exception 'This message is unavailable.'; end if;
  if slot_one then
    update public.private_chat_threads set participant_one_last_read_at = seen
      where id = p_thread_id and coalesce(participant_one_last_read_at, '-infinity') < seen;
  else
    update public.private_chat_threads set participant_two_last_read_at = seen
      where id = p_thread_id and coalesce(participant_two_last_read_at, '-infinity') < seen;
  end if;
end;
$$;

revoke all on function public.send_mobile_private_chat(text,uuid,text,uuid,uuid,text,uuid),
  public.review_mobile_private_chat(uuid,text,uuid,timestamptz,text,text),
  public.read_private_chat_message(uuid,text,uuid,uuid) from public, anon;
grant execute on function public.send_mobile_private_chat(text,uuid,text,uuid,uuid,text,uuid),
  public.review_mobile_private_chat(uuid,text,uuid,timestamptz,text,text),
  public.read_private_chat_message(uuid,text,uuid,uuid) to authenticated;
