begin;
create table amora_private.guest_claims(
 person_id uuid primary key references public.people(id),
 token_hash text not null unique,
 created_at timestamptz not null default now()
);
alter table amora_private.guest_claims enable row level security;
revoke all on amora_private.guest_claims from public,anon,authenticated;
create function public.guest_submit_payment(p_name text,p_amount bigint,p_reference text,p_paid_at timestamptz,p_event uuid,p_payment uuid,p_hash text)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid; ev public.events%rowtype;
begin
 if not public.intake_is_open() then raise exception 'Guest intake is closed';end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 150 or p_reference is null or length(btrim(p_reference)) not between 1 and 100 or p_paid_at is null or p_paid_at>now()+interval '1 day' or p_hash !~ '^[a-f0-9]{64}$' or p_payment is null then raise exception 'Invalid submission';end if;
 select * into ev from public.events where id=p_event for update;
 if not found or ev.status<>'published' or not ev.guests_allowed or ev.price_tzs<=0 or p_amount is distinct from ev.price_tzs or (ev.starts_at is not null and ev.starts_at<=now()) then raise exception 'Event or payment amount unavailable';end if;
 if (select count(*) from public.event_tickets where event_id=ev.id and revoked_at is null)>=ev.capacity then raise exception 'Event full';end if;
 if not exists(select 1 from storage.objects where bucket_id='payment-evidence' and name=p_payment::text||'/evidence') then raise exception 'Evidence required';end if;
 insert into public.people(full_name,kind,status) values(btrim(p_name),'guest','active') returning id into pid;
 insert into public.payments(id,person_id,amount_tzs,reference,paid_at,purpose,event_id) values(p_payment,pid,p_amount,upper(btrim(p_reference)),p_paid_at,'Guest admission',ev.id);
 insert into amora_private.guest_claims(person_id,token_hash) values(pid,p_hash);
 return p_payment;
end $$;
create function public.guest_payment_status(p_hash text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',pe.full_name,'payment',p.id,'amount',p.amount_tzs,'status',p.status,'event',e.name,'date',e.starts_at,'receipt',case when p.status='verified' then r.id else null end,'ticket',case when p.status='verified' and t.revoked_at is null then t.token else null end,'ticket_id',case when p.status='verified' and t.revoked_at is null then t.id else null end,'checked_in',t.checked_in_at is not null)
 from amora_private.guest_claims g join public.people pe on pe.id=g.person_id join public.payments p on p.person_id=pe.id join public.events e on e.id=p.event_id left join public.contributions c on c.payment_id=p.id left join public.receipts r on r.contribution_id=c.id left join public.event_tickets t on t.person_id=pe.id and t.event_id=e.id where g.token_hash=p_hash and pe.status='active' limit 1
$$;
create function public.guest_apply_membership(p_name text,p_reason text,p_skills text,p_hash text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid; app uuid;
begin
 if not public.intake_is_open() then raise exception 'Applications closed';end if;
 if p_name is null or p_reason is null or p_skills is null or length(btrim(p_name)) not between 1 and 150 or length(btrim(p_reason)) not between 1 and 2000 or length(btrim(p_skills)) not between 1 and 2000 then raise exception 'Complete all three questions';end if;
 if p_hash is not null then
 select pe.id into pid from amora_private.guest_claims g join public.people pe on pe.id=g.person_id where g.token_hash=p_hash and pe.status='active' and pe.kind='guest' and pe.auth_id is null for update of pe;
 if pid is null then raise exception 'Invalid guest reference';end if;
 else insert into public.people(full_name,kind,status) values(btrim(p_name),'guest','active') returning id into pid;
 end if;
 insert into public.membership_applications(person_id,full_name,reason,skills) values(pid,btrim(p_name),btrim(p_reason),btrim(p_skills)) returning id into app;
 return app;
end $$;
create function public.approve_guest_issued(p_actor uuid,p_application uuid,p_user uuid,p_login text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.membership_applications%rowtype;
begin
 if not exists(select 1 from public.people pe join public.user_roles r on r.user_id=pe.auth_id where pe.auth_id=p_actor and pe.status='active' and not pe.must_change_password and r.role in ('admin','owner')) then raise exception 'Administrator required';end if;
 select * into a from public.membership_applications where id=p_application and status='pending' for update;
 if not found then raise exception 'Application unavailable';end if;
 if p_login !~ '^AMR-[A-Z0-9]{4,20}$' or not exists(select 1 from auth.users where id=p_user and email=lower(p_login)||'@accounts.amora.invalid' and email_confirmed_at is not null) then raise exception 'Issued account required';end if;
 update public.people set auth_id=p_user,login_id=p_login,kind='member',full_name=a.full_name,must_change_password=true where id=a.person_id and auth_id is null and kind='guest' and status='active';
 if not found then raise exception 'Guest already has an account';end if;
 update public.membership_applications set status='approved',reviewed_by=p_actor,reviewed_at=now() where id=a.id;
 insert into public.audit_logs(actor,action,target) values(p_actor,'guest_membership_issued',a.id);
 return a.person_id;
end $$;
revoke all on function public.guest_submit_payment(text,bigint,text,timestamptz,uuid,uuid,text),public.guest_payment_status(text),public.guest_apply_membership(text,text,text,text),public.approve_guest_issued(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.guest_submit_payment(text,bigint,text,timestamptz,uuid,uuid,text),public.guest_payment_status(text),public.guest_apply_membership(text,text,text,text),public.approve_guest_issued(uuid,uuid,uuid,text) to service_role;
commit;