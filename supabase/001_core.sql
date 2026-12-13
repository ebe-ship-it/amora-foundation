-- AMORA core schema draft. Apply only in a fresh development Supabase project.
-- Not yet tested against a live PostgreSQL/Supabase instance. Do not use real data.
begin;
create table public.people (
 id uuid primary key default gen_random_uuid(), auth_id uuid unique references auth.users(id) on delete set null,
 full_name text not null check(length(trim(full_name)) between 1 and 150), kind text not null check(kind in ('guest','member')),
 status text not null default 'pending' check(status in ('pending','active','suspended')), created_at timestamptz not null default now()
);
create table public.user_roles (user_id uuid references auth.users(id) on delete cascade, role text check(role in ('admin','treasurer','staff','owner','it')), primary key(user_id,role));
create table public.events (id uuid primary key default gen_random_uuid(), name text not null, description text not null default '', venue text, starts_at timestamptz, price_tzs bigint not null check(price_tzs>=0), capacity integer not null check(capacity>0), guests_allowed boolean not null default false, status text not null default 'draft' check(status in ('draft','published','cancelled')));
create table public.campaigns (id uuid primary key default gen_random_uuid(), name text not null, goal_tzs bigint not null check(goal_tzs>0), published boolean default false);
create table public.payments (id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id), amount_tzs bigint not null check(amount_tzs between 1 and 1000000000), reference text not null check(length(reference) between 1 and 100), paid_at timestamptz not null, purpose text not null, event_id uuid references public.events(id), campaign_id uuid references public.campaigns(id), status text not null default 'pending' check(status in ('pending','verified','rejected','reversed')), created_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid references auth.users(id), review_reason text, check(event_id is null or campaign_id is null));
create unique index payment_reference_unique on public.payments(upper(trim(reference)));
create table public.contributions (id uuid primary key default gen_random_uuid(), payment_id uuid not null unique references public.payments(id), person_id uuid not null references public.people(id), amount_tzs bigint not null check(amount_tzs>0), verified_at timestamptz not null default now());
create table public.ledger (id uuid primary key default gen_random_uuid(), contribution_id uuid references public.contributions(id), kind text not null check(kind in ('income','reversal','expense')), amount_tzs bigint not null check(amount_tzs<>0), created_at timestamptz not null default now(), unique(contribution_id,kind));
create table public.receipts (id uuid primary key default gen_random_uuid(), contribution_id uuid not null unique references public.contributions(id), issued_at timestamptz default now());
create table public.event_tickets (id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id), event_id uuid not null references public.events(id), payment_id uuid references public.payments(id), token uuid not null unique default gen_random_uuid(), revoked_at timestamptz, checked_in_at timestamptz, checked_in_by uuid references auth.users(id), unique(person_id,event_id));
create table public.membership_applications(id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id), full_name text not null, reason text not null, skills text not null, status text not null default 'pending' check(status in ('pending','approved','rejected')), reviewed_by uuid references auth.users(id), reviewed_at timestamptz, created_at timestamptz default now());
create unique index single_pending_application on public.membership_applications(person_id) where status='pending';
create table public.notifications(id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id), title text not null, message text not null, created_at timestamptz default now(), read_at timestamptz);
create table public.audit_logs(id bigint generated always as identity primary key, actor uuid references auth.users(id), action text not null, target uuid, created_at timestamptz default now());
-- Authorization functions have a fixed search path, and role writes are never granted to clients.
create function public.has_role(wanted text) returns boolean language sql stable security definer set search_path='' as $$select exists(select 1 from public.user_roles where user_id=auth.uid() and role=wanted)$$;
create function public.my_person() returns uuid language sql stable security definer set search_path='' as $$select id from public.people where auth_id=auth.uid() and status='active'$$;
create function public.is_privileged() returns boolean language sql stable security definer set search_path='' as $$select public.has_role('owner') or public.has_role('admin') or public.has_role('treasurer')$$;
-- RLS is deny-by-default. Only explicitly granted read access and RPCs are exposed.
do $$declare t text; begin foreach t in array array['people','user_roles','events','campaigns','payments','contributions','ledger','receipts','event_tickets','membership_applications','notifications','audit_logs'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); end loop; end$$;
grant select on public.events, public.campaigns to anon, authenticated;
grant select on public.people,public.user_roles,public.payments,public.contributions,public.ledger,public.receipts,public.event_tickets,public.membership_applications,public.notifications,public.audit_logs to authenticated;
create policy people_read on public.people for select to authenticated using (auth_id=auth.uid() or public.is_privileged());
create policy role_read on public.user_roles for select to authenticated using(user_id=auth.uid() or public.has_role('owner'));
create policy event_read on public.events for select to anon,authenticated using(status='published' or public.has_role('admin') or public.has_role('owner'));
create policy campaign_read on public.campaigns for select to anon,authenticated using(published or public.is_privileged());
create policy payment_read on public.payments for select to authenticated using(person_id=public.my_person() or public.is_privileged());
create policy contribution_read on public.contributions for select to authenticated using(person_id=public.my_person() or public.is_privileged());
create policy ledger_read on public.ledger for select to authenticated using(public.is_privileged());
create policy receipt_read on public.receipts for select to authenticated using(exists(select 1 from public.contributions c where c.id=contribution_id));
create policy tickets_read on public.event_tickets for select to authenticated using(person_id=public.my_person() or public.is_privileged());
create policy applications_read on public.membership_applications for select to authenticated using(person_id=public.my_person() or public.has_role('admin') or public.has_role('owner'));
create policy notification_read on public.notifications for select to authenticated using(person_id=public.my_person());
create policy audit_read on public.audit_logs for select to authenticated using(public.is_privileged());
create function public.submit_payment(p_amount bigint,p_reference text,p_date timestamptz,p_purpose text,p_event uuid default null,p_campaign uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare pid uuid:=public.my_person(); result uuid;
begin
 if pid is null then raise exception 'Active profile required'; end if;
 if p_date>now()+interval '1 day' then raise exception 'Invalid date'; end if;
 if p_event is not null and not exists(select 1 from public.events e join public.people p on p.id=pid where e.id=p_event and e.status='published' and (e.guests_allowed or p.kind='member')) then raise exception 'Event unavailable'; end if;
 if p_campaign is not null and not exists(select 1 from public.campaigns where id=p_campaign and published) then raise exception 'Campaign unavailable'; end if;
 insert into public.payments(person_id,amount_tzs,reference,paid_at,purpose,event_id,campaign_id) values(pid,p_amount,upper(trim(p_reference)),p_date,p_purpose,p_event,p_campaign) returning id into result;
 insert into public.notifications(person_id,title,message) values(pid,'Payment submitted','Awaiting treasurer verification.');return result;
end$$;
create function public.verify_payment(p_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.payments%rowtype; c uuid; e public.events%rowtype; paid bigint;
begin
 if not public.has_role('treasurer') then raise exception 'Treasurer required'; end if;
 select * into p from public.payments where id=p_id for update;
 if not found or p.status<>'pending' then raise exception 'Payment is not pending';end if;
 update public.payments set status='verified',reviewed_by=auth.uid(),reviewed_at=now() where id=p_id;
 insert into public.contributions(payment_id,person_id,amount_tzs) values(p.id,p.person_id,p.amount_tzs) returning id into c;
 insert into public.ledger(contribution_id,kind,amount_tzs) values(c,'income',p.amount_tzs);
 insert into public.receipts(contribution_id) values(c);
 if p.event_id is not null then
  -- Serialize ticket allocation for the event and check current eligibility.
  select * into e from public.events where id=p.event_id for update;
  select coalesce(sum(amount_tzs),0) into paid from public.payments where person_id=p.person_id and event_id=p.event_id and status='verified';
  if e.status='published' and paid>=e.price_tzs and (select count(*) from public.event_tickets where event_id=e.id and revoked_at is null)<e.capacity then
   insert into public.event_tickets(person_id,event_id,payment_id) values(p.person_id,e.id,p.id) on conflict(person_id,event_id) do nothing;
   if found then insert into public.notifications(person_id,title,message) values(p.person_id,'Download your QR ticket','Save your QR ticket before the event. Keep it private.'); end if;
  end if;
 end if;
 insert into public.notifications(person_id,title,message) values(p.person_id,'Payment verified','Your verified contribution is recorded.');
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'payment_verified',p_id);return c;
end$$;
create function public.reject_payment(p_id uuid,p_reason text) returns void language plpgsql security definer set search_path='' as $$declare pid uuid;begin
 if not public.has_role('treasurer') or length(trim(p_reason))=0 then raise exception 'Treasurer and reason required';end if;
 update public.payments set status='rejected',review_reason=p_reason,reviewed_by=auth.uid(),reviewed_at=now() where id=p_id and status='pending' returning person_id into pid;
 if not found then raise exception 'Not pending';end if;
 insert into public.notifications(person_id,title,message) values(pid,'Payment rejected',p_reason);
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'payment_rejected',p_id);
end$$;
create function public.check_in(p_token uuid,p_event uuid) returns text language plpgsql security definer set search_path='' as $$declare t public.event_tickets%rowtype;begin
 if not (public.has_role('staff') or public.has_role('admin')) then raise exception 'Event staff required';end if;
 select * into t from public.event_tickets where token=p_token for update;
 if not found then return 'invalid';end if;
 if t.event_id<>p_event then return 'wrong_event';end if;
 if t.revoked_at is not null then return 'revoked';end if;
 if t.checked_in_at is not null then return 'already_used';end if;
 if not exists(select 1 from public.events where id=p_event and status='published') then return 'event_unavailable';end if;
 if t.payment_id is not null and not exists(select 1 from public.payments where id=t.payment_id and status='verified') then return 'payment_invalid';end if;
 update public.event_tickets set checked_in_at=now(),checked_in_by=auth.uid() where id=t.id;
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'ticket_checked_in',t.id);return 'admitted';
end$$;
create function public.review_membership(p_application uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$declare a public.membership_applications%rowtype;begin
 if not public.has_role('admin') then raise exception 'Membership admin required';end if;
 select * into a from public.membership_applications where id=p_application for update;
 if not found or a.status<>'pending' then raise exception 'Application not pending';end if;
 update public.membership_applications set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=now() where id=a.id;
 -- Do not activate account or claim identity until separate verified account-linking workflow is complete.
 insert into public.notifications(person_id,title,message) values(a.person_id,'Membership reviewed',case when p_approve then 'Approved; complete secure account activation.' else 'Application not approved.' end);
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'membership_reviewed',a.id);
end$$;
-- All security-definer functions require explicit EXECUTE grants.
revoke all on function public.has_role(text),public.my_person(),public.is_privileged(),public.submit_payment(bigint,text,timestamptz,text,uuid,uuid),public.verify_payment(uuid),public.reject_payment(uuid,text),public.check_in(uuid,uuid),public.review_membership(uuid,boolean) from public,anon,authenticated;
grant execute on function public.has_role(text),public.my_person(),public.is_privileged() to authenticated,anon;
grant execute on function public.submit_payment(bigint,text,timestamptz,text,uuid,uuid),public.verify_payment(uuid),public.reject_payment(uuid,text),public.check_in(uuid,uuid),public.review_membership(uuid,boolean) to authenticated;
commit;
-- Next migration: private storage, guest credential exchange, registration and identity linking,
-- secure role bootstrap, per-event staff assignments, reversals, expense approval, achievements,
-- MFA enforcement, rate limits, and integration tests. Do not grant browser direct write access.
