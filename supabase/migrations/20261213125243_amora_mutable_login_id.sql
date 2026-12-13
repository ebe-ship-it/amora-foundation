begin;
create table amora_private.login_attempts (key_hash text primary key, window_start timestamptz not null, attempts integer not null);
alter table amora_private.login_attempts enable row level security;
revoke all on amora_private.login_attempts from public,anon,authenticated;
create function public.resolve_issued_login(p_login text)
returns text language plpgsql security definer set search_path='' as $$
declare h text; n integer; result text;
begin
 if p_login is null or p_login !~ '^AMR-[A-Z0-9]{4,20}$' then return null;end if;
 h:=encode(sha256(convert_to(p_login,'UTF8')),'hex');
 insert into amora_private.login_attempts(key_hash,window_start,attempts) values(h,now(),1)
 on conflict(key_hash) do update set attempts=case when amora_private.login_attempts.window_start<now()-interval '5 minutes' then 1 else amora_private.login_attempts.attempts+1 end,
 window_start=case when amora_private.login_attempts.window_start<now()-interval '5 minutes' then now() else amora_private.login_attempts.window_start end returning attempts into n;
 if n>12 then return null;end if;
 select u.email into result from public.people pe join auth.users u on u.id=pe.auth_id where pe.login_id=p_login and pe.status='active' and u.email like '%@accounts.amora.invalid';
 return result;
end $$;
create function public.change_issued_login(p_user uuid,p_old text,p_new text)
returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 if p_new is null or p_new !~ '^AMR-[A-Z0-9]{4,20}$' or p_new=p_old then raise exception 'Choose a different valid ID';end if;
 update public.people set login_id=p_new where auth_id=p_user and login_id=p_old and status='active' and not must_change_password returning id into pid;
 if pid is null then raise exception 'Active issued account required';end if;
 delete from auth.sessions where user_id=p_user;
 insert into public.audit_logs(actor,action,target) values(p_user,'issued_login_changed',pid);
end $$;
revoke all on function public.resolve_issued_login(text),public.change_issued_login(uuid,text,text) from public,anon,authenticated;
grant execute on function public.resolve_issued_login(text),public.change_issued_login(uuid,text,text) to service_role;
commit;