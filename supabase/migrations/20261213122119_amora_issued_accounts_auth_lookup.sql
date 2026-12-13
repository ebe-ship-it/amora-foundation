begin;
-- Only the trusted service backend can call this function; auth.users is otherwise private.
alter function public.provision_issued_account(uuid,uuid,text,text,text,text) security definer;
revoke all on function public.provision_issued_account(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.provision_issued_account(uuid,uuid,text,text,text,text) to service_role;
commit;