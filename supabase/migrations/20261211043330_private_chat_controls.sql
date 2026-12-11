-- Read acknowledgements must not invalidate a control shown on either client.
alter table public.private_chat_threads add column control_version bigint not null default 0;

create function public.advance_private_chat_control_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.control_version := old.control_version + 1;
  return new;
end;
$$;

create trigger advance_private_chat_control_version before update on public.private_chat_threads
for each row when (
  (old.status, old.last_message_at, old.participant_one_archived_at, old.participant_two_archived_at)
  is distinct from
  (new.status, new.last_message_at, new.participant_one_archived_at, new.participant_two_archived_at)
) execute function public.advance_private_chat_control_version();

create function public.manage_private_chat(
  p_thread_id uuid, p_actor_kind text, p_actor_id uuid, p_version bigint, p_action text, p_note text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_version bigint;
begin
  if auth.uid() is null or public.private_chat_profile_owner(p_actor_kind, p_actor_id) is distinct from auth.uid() then
    raise exception 'Choose a profile you manage.';
  end if;
  select control_version into current_version from public.private_chat_threads
  where id = p_thread_id and ((participant_one_kind = p_actor_kind and participant_one_id = p_actor_id)
    or (participant_two_kind = p_actor_kind and participant_two_id = p_actor_id)) for update;
  if not found then raise exception 'This chat is unavailable for the selected profile.'; end if;
  if current_version is distinct from p_version then
    raise exception 'This chat changed. Check it before trying again.';
  end if;
  case p_action
    when 'archive' then return public.archive_private_chat_thread(p_thread_id, p_actor_kind, p_actor_id);
    when 'unarchive' then return public.unarchive_private_chat_thread(p_thread_id, p_actor_kind, p_actor_id);
    when 'block' then return public.block_private_chat_thread(p_thread_id, p_actor_kind, p_actor_id, p_note);
    when 'unblock' then return public.unblock_private_chat_thread(p_thread_id, p_actor_kind, p_actor_id);
    else raise exception 'Choose a chat action.';
  end case;
end;
$$;
revoke all on function public.manage_private_chat(uuid,text,uuid,bigint,text,text) from public, anon;
grant execute on function public.manage_private_chat(uuid,text,uuid,bigint,text,text) to authenticated;
