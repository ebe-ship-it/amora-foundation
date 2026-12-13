begin;
-- All issued identities are members; operational duties are additive.
-- Ordinary administrators can assign operational roles to non-admin accounts.
-- Only the owner can grant admin or change another administrator's roles.
create or replace function public.set_portal_role(p_person uuid,p_role text,p_assign boolean)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid; owner_allowed boolean:=public.has_role('owner');
begin
 if not (owner_allowed or public.has_role('admin')) or p_assign is null or p_role is null or p_role not in ('admin','treasurer','staff','it') or (p_role='admin' and not owner_allowed) then raise exception 'Insufficient role management permission';end if;
 select auth_id into uid from public.people where id=p_person and status='active' and kind='member' and login_id is not null for update;
 if uid is null or uid=auth.uid() or exists(select 1 from public.user_roles where user_id=uid and (role='owner' or (role='admin' and not owner_allowed))) then raise exception 'Account cannot be changed';end if;
 if p_assign then insert into public.user_roles(user_id,role) values(uid,p_role) on conflict do nothing;
 else delete from public.user_roles where user_id=uid and role=p_role;
 if p_role='staff' then delete from public.event_staff_assignments where user_id=uid;end if;end if;
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'role_'||p_role||case when p_assign then '_assigned' else '_removed' end,p_person);
end $$;
create function public.provision_member_roles(p_actor uuid,p_user uuid,p_login text,p_name text,p_roles text[])
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid; owner_allowed boolean; role_name text;
begin
 select exists(select 1 from public.people a join public.user_roles r on r.user_id=a.auth_id where a.auth_id=p_actor and a.status='active' and not a.must_change_password and r.role='owner') into owner_allowed;
 if not exists(select 1 from public.people a join public.user_roles r on r.user_id=a.auth_id where a.auth_id=p_actor and a.status='active' and not a.must_change_password and r.role in ('admin','owner')) then raise exception 'Administrator required';end if;
 if p_roles is null or cardinality(p_roles)>4 or exists(select 1 from unnest(p_roles) as x(role) where role is null or role not in ('admin','staff','treasurer','it') or (role='admin' and not owner_allowed)) then raise exception 'Invalid roles';end if;
 pid:=public.provision_issued_account(p_actor,p_user,p_login,p_name,'member',null);
 foreach role_name in array p_roles loop
 insert into public.user_roles(user_id,role) values(p_user,role_name) on conflict do nothing;
 insert into public.audit_logs(actor,action,target) values(p_actor,'role_'||role_name||'_assigned',pid);
 end loop;
 return pid;
end $$;
create function public.member_directory_roles()
returns table(person_id uuid,assigned_roles text[]) language plpgsql stable security definer set search_path='' as $$
begin
 if not(public.has_role('owner') or public.has_role('admin')) then raise exception 'Administrator required';end if;
 return query select pe.id,coalesce(array_agg(r.role order by r.role) filter(where r.role is not null),array[]::text[]) from public.people pe left join public.user_roles r on r.user_id=pe.auth_id where pe.kind='member' group by pe.id;
end $$;
revoke all on function public.provision_member_roles(uuid,uuid,text,text,text[]) from public,anon,authenticated;
grant execute on function public.provision_member_roles(uuid,uuid,text,text,text[]) to service_role;
revoke all on function public.member_directory_roles() from public,anon,authenticated;
grant execute on function public.member_directory_roles() to authenticated;
revoke all on function public.set_portal_role(uuid,text,boolean) from public,anon;
grant execute on function public.set_portal_role(uuid,text,boolean) to authenticated;
commit;