begin;
alter table public.people add column login_id text unique check (login_id ~ '^AMR-[A-Z0-9]{4,20}$');
grant select (login_id) on public.people to authenticated;
-- Invitation-only: ordinary authenticated identities cannot self-provision.
create or replace function public.ensure_portal_profile_internal()
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  select id into pid from public.people where auth_id=auth.uid() and login_id is not null;
  if not found then raise exception 'An administrator must issue your AMORA ID first'; end if;
  return pid;
end $$;
revoke all on function public.ensure_portal_profile_internal() from public, anon, authenticated;
-- Account creation uses the Auth Admin API, then this atomic service-only operation.
create function public.provision_issued_account(p_actor uuid,p_user uuid,p_login text,p_name text,p_kind text,p_role text default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare pid uuid;
begin
  if not exists(select 1 from public.people a join public.user_roles r on r.user_id=a.auth_id
    where a.auth_id=p_actor and a.status='active' and r.role in ('admin','owner')) then raise exception 'Administrator required'; end if;
  if p_role is not null and (p_role not in ('admin','treasurer','staff','it') or not exists(select 1 from public.user_roles where user_id=p_actor and role='owner')) then raise exception 'Owner required for staff roles'; end if;
  if p_kind not in ('member','guest') or (p_role is not null and p_kind<>'member') or p_login !~ '^AMR-[A-Z0-9]{4,20}$' then raise exception 'Invalid account';end if;
  if not exists(select 1 from auth.users where id=p_user and email=lower(p_login)||'@accounts.amora.invalid' and email_confirmed_at is not null) then raise exception 'Issued identity required';end if;
  insert into public.people(auth_id,login_id,full_name,kind,status) values(p_user,p_login,btrim(p_name),p_kind,'active') returning id into pid;
  if p_role is not null then insert into public.user_roles(user_id,role) values(p_user,p_role);end if;
  insert into public.audit_logs(actor,action,target) values(p_actor,'account_issued',pid);
  return pid;
end $$;
revoke all on function public.provision_issued_account(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.provision_issued_account(uuid,uuid,text,text,text,text) to service_role;
create function public.issued_reset_target(p_actor uuid,p_person uuid)
returns table(auth_id uuid,login_id text) language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.people p join public.user_roles r on r.user_id=p.auth_id where p.auth_id=p_actor and p.status='active' and r.role='owner') then raise exception 'Owner required';end if;
  return query select p.auth_id,p.login_id from public.people p where p.id=p_person and p.status='active' and p.login_id is not null and p.auth_id<>p_actor and not exists(select 1 from public.user_roles r where r.user_id=p.auth_id);
end $$;
revoke all on function public.issued_reset_target(uuid,uuid) from public,anon,authenticated;
grant execute on function public.issued_reset_target(uuid,uuid) to service_role;
create function public.finish_issued_reset(p_actor uuid,p_person uuid)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
  select t.auth_id into uid from public.issued_reset_target(p_actor,p_person) t;
  if uid is null then raise exception 'Reset not allowed';end if;
  delete from auth.sessions where user_id=uid;
  insert into public.audit_logs(actor,action,target) values(p_actor,'issued_password_reset',p_person);
end $$;
revoke all on function public.finish_issued_reset(uuid,uuid) from public,anon,authenticated;
grant execute on function public.finish_issued_reset(uuid,uuid) to service_role;
commit;