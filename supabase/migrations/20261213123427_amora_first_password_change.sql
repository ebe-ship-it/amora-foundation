begin;
alter table public.people add column if not exists must_change_password boolean not null default true;
grant select (must_change_password) on public.people to authenticated;
create or replace function public.my_person() returns uuid language sql stable security definer set search_path='' as $$
  select id from public.people where auth_id=auth.uid() and status='active' and login_id is not null and not must_change_password and amora_private.valid_session()
$$;
create or replace function public.has_role(wanted text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'aal'='aal2',false) and amora_private.valid_session()
    and exists(select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
      where r.user_id=auth.uid() and r.role=wanted and p.status='active' and p.login_id is not null and not p.must_change_password)
$$;
create or replace function public.issued_reset_target(p_actor uuid,p_person uuid)
returns table(auth_id uuid,login_id text) language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from public.people p join public.user_roles r on r.user_id=p.auth_id
    where p.auth_id=p_actor and p.status='active' and not p.must_change_password and r.role in ('admin','owner')) then raise exception 'Administrator required';end if;
  return query select p.auth_id,p.login_id from public.people p where p.id=p_person and p.status='active'
    and p.login_id is not null and p.auth_id<>p_actor and not exists(select 1 from public.user_roles r where r.user_id=p.auth_id);
end $$;
create function public.prepare_issued_reset(p_actor uuid,p_person uuid)
returns table(auth_id uuid,login_id text) language plpgsql security definer set search_path='' as $$
declare uid uuid; lid text;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,41));
  if (select count(*) from public.audit_logs where actor=p_actor and action='issued_password_reset_started' and created_at>now()-interval '1 hour')>=20 then raise exception 'Reset rate limit reached';end if;
  select t.auth_id,t.login_id into uid,lid from public.issued_reset_target(p_actor,p_person) t;
  if uid is null then raise exception 'Reset not allowed';end if;
  update public.people set must_change_password=true where id=p_person;
  delete from auth.sessions where user_id=uid;
  insert into public.audit_logs(actor,action,target) values(p_actor,'issued_password_reset_started',p_person);
  return query select uid,lid;
end $$;
create function public.finish_issued_password_change(p_user uuid,p_login text)
returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  update public.people set must_change_password=false where auth_id=p_user and login_id=p_login and status='active' returning id into pid;
  if pid is null then raise exception 'Issued account required';end if;
  delete from auth.sessions where user_id=p_user;
  insert into public.audit_logs(actor,action,target) values(p_user,'issued_password_changed',pid);
end $$;
revoke all on function public.prepare_issued_reset(uuid,uuid), public.finish_issued_password_change(uuid,text) from public,anon,authenticated;
grant execute on function public.prepare_issued_reset(uuid,uuid), public.finish_issued_password_change(uuid,text) to service_role;
commit;