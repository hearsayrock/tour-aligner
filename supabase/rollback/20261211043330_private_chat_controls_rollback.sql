drop function public.manage_private_chat(uuid,text,uuid,bigint,text,text);
drop trigger advance_private_chat_control_version on public.private_chat_threads;
drop function public.advance_private_chat_control_version();
alter table public.private_chat_threads drop column control_version;
