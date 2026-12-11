-- Messages and decisions remain in the original chat tables. Only retry receipts are discarded.
drop function public.read_private_chat_message(uuid,text,uuid,uuid);
drop function public.review_mobile_private_chat(uuid,text,uuid,timestamptz,text,text);
drop function public.send_mobile_private_chat(text,uuid,text,uuid,uuid,text,uuid);
drop table public.private_chat_send_receipts;
