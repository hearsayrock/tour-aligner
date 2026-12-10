begin;
drop trigger check_event_calendar_day on public.events;
drop trigger check_unavailable_calendar_day on public.venue_unavailable_dates;
drop function public.guard_venue_calendar_day();
drop function public.read_show_logistics(uuid,text,uuid);
drop function public.save_show_logistics(uuid,uuid,jsonb);
-- Existing calendar blocks and logistics remain ordinary application data.
commit;
