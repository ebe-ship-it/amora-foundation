begin;
create table amora_private.owner_bootstrap(
 singleton boolean primary key default true check(singleton),
 token_hash text not null,
 expires_at timestamptz not null,
 claim_id uuid,
 claimed_at timestamptz
);
alter table amora_private.owner_bootstrap enable row level security;
revoke all on amora_private.owner_bootstrap from public,anon,authenticated;
create function public.claim_owner_setup(p_code text)
returns uuid language plpgsql security definer set search_path='' as $$
declare claim uuid:=gen_random_uuid();
begin
 if p_code is null or p_code !~ '^[a-f0-9]{64}$' then return null;end if;
 if exists(select 1 from public.user_roles where role='owner') then return null;end if;
 update amora_private.owner_bootstrap set claim_id=claim,claimed_at=now()
 where singleton and claim_id is null and expires_at>now()
 and token_hash=encode(sha256(convert_to(p_code,'UTF8')),'hex');
 if not found then return null;end if;
 return claim;
end $$;
create function public.complete_owner_setup(p_claim uuid,p_user uuid,p_login text,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 perform pg_catalog.pg_advisory_xact_lock(80264201);
 if exists(select 1 from public.user_roles where role='owner') then raise exception 'Owner already exists';end if;
 if not exists(select 1 from amora_private.owner_bootstrap where singleton and claim_id=p_claim and claimed_at>now()-interval '5 minutes' for update) then raise exception 'Setup claim expired';end if;
 if p_login !~ '^AMR-[A-Z0-9]{4,20}$' or not exists(select 1 from auth.users where id=p_user and email=lower(p_login)||'@accounts.amora.invalid' and email_confirmed_at is not null) then raise exception 'Issued account required';end if;
 insert into public.people(auth_id,login_id,full_name,kind,status,must_change_password) values(p_user,p_login,btrim(p_name),'member','active',false) returning id into pid;
 insert into public.user_roles(user_id,role) values(p_user,'owner');
 insert into public.audit_logs(actor,action,target) values(p_user,'owner_setup_completed',pid);
 delete from amora_private.owner_bootstrap where singleton;
 return pid;
end $$;
revoke all on function public.claim_owner_setup(text),public.complete_owner_setup(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.claim_owner_setup(text),public.complete_owner_setup(uuid,uuid,text,text) to service_role;
commit;