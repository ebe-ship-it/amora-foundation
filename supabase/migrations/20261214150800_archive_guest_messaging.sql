begin;
-- Retain old conversations for authorized AMORA administrators. Disable public
-- guest chat and new replies without deleting or editing historical messages.
revoke execute on function public.guest_contact_start(uuid,text,text),
 public.guest_contact_get(uuid), public.guest_contact_send(uuid,uuid,text),
 public.admin_guest_contact_reply(uuid,uuid,text), public.admin_guest_contact_set_status(uuid,text)
 from public,anon,authenticated;
commit;
