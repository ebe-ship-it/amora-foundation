begin;
create function public.delete_suspended_account(p_person uuid,p_confirm_id text)
returns void language plpgsql security definer set search_path='' as $$
declare target public.people%rowtype;
begin
  if not (public.has_role('owner') or public.has_role('admin')) then raise exception 'Administrator required'; end if;
  select * into target from public.people where id=p_person for update;
  if not found or target.auth_id is null or target.auth_id=auth.uid() or target.kind<>'member' or target.status<>'suspended' or target.login_id is null or p_confirm_id is distinct from target.login_id then
    raise exception 'Only a suspended ordinary account with its exact confirmed ID may be deleted';
  end if;
  perform 1 from auth.users where id=target.auth_id for update;
  if not found or exists(select 1 from public.user_roles where user_id=target.auth_id) then raise exception 'Privileged or missing accounts cannot be deleted'; end if;
  if exists(select 1 from storage.objects where owner_id=target.auth_id::text) then raise exception 'Account owns stored evidence; retain the suspended account';end if;
  if exists(select 1 from public.payments where person_id=p_person)
     or exists(select 1 from public.contributions where person_id=p_person)
     or exists(select 1 from public.event_tickets where person_id=p_person)
     or exists(select 1 from public.issued_certificates where person_id=p_person)
     or exists(select 1 from public.membership_applications where person_id=p_person)
     or exists(select 1 from public.audit_logs where actor=target.auth_id)
  then raise exception 'Account has records that must be retained; keep it suspended'; end if;
  -- Other dependent records cause a foreign-key failure and roll back the entire operation.
  delete from public.people where id=p_person;
  delete from auth.sessions where user_id=target.auth_id;
  delete from auth.users where id=target.auth_id;
  if not found then raise exception 'Account deletion not confirmed';end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'suspended_account_deleted',p_person);
exception when foreign_key_violation then
  raise exception 'Account has related records that must be retained; keep it suspended';
end $$;
revoke all on function public.delete_suspended_account(uuid,text) from public,anon;
grant execute on function public.delete_suspended_account(uuid,text) to authenticated;
commit;