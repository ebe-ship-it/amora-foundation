begin;
-- AMORA core schema draft. Apply only in a fresh development Supabase project.
-- Not yet tested against a live PostgreSQL/Supabase instance. Do not use real data.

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

-- Next migration: private storage, guest credential exchange, registration and identity linking,
-- secure role bootstrap, per-event staff assignments, reversals, expense approval, achievements,
-- MFA enforcement, rate limits, and integration tests. Do not grant browser direct write access.

-- Prepared for a local Supabase test project. The demo uses IndexedDB.

create function public.can_manage_gallery() returns boolean
language sql stable set search_path = '' as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
    and (public.has_role('admin') or public.has_role('owner'));
$$;
revoke all on function public.can_manage_gallery() from public;
grant execute on function public.can_manage_gallery() to anon, authenticated;

create table public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 100),
  description text not null default '' check (length(description) <= 1500),
  category text not null check (category in ('event', 'charity', 'memory')),
  photo_date date not null,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.gallery_albums(id) on delete cascade,
  caption text not null default '' check (length(caption) <= 240),
  position smallint not null default 0 check (position >= 0),
  approved boolean not null default false check (not approved or length(btrim(caption)) > 0),
  featured boolean not null default false,
  is_cover boolean not null default false,
  allow_download boolean not null default false,
  preview_path text generated always as (album_id::text || '/' || id::text || '/preview.webp') stored,
  original_path text generated always as (album_id::text || '/' || id::text || '/original') stored
);
create unique index gallery_one_cover_per_album on public.gallery_photos(album_id) where is_cover;
create index gallery_photos_display on public.gallery_photos(album_id, position, id);

alter table public.gallery_albums enable row level security;
alter table public.gallery_photos enable row level security;
revoke all on public.gallery_albums, public.gallery_photos from anon, authenticated;
grant select on public.gallery_albums, public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_albums, public.gallery_photos to authenticated;

create policy gallery_albums_read on public.gallery_albums for select to anon, authenticated
  using (published or (select public.can_manage_gallery()));
create policy gallery_albums_manage on public.gallery_albums for all to authenticated
  using ((select public.can_manage_gallery())) with check ((select public.can_manage_gallery()));
create policy gallery_photos_read on public.gallery_photos for select to anon, authenticated
  using ((select public.can_manage_gallery()) or (approved and exists (
    select 1 from public.gallery_albums a where a.id = album_id and a.published
  )));
create policy gallery_photos_manage on public.gallery_photos for all to authenticated
  using ((select public.can_manage_gallery())) with check ((select public.can_manage_gallery()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('amora-gallery', 'amora-gallery', false, 4194304, array['image/jpeg','image/png','image/webp']);

-- Grant object visibility only when its approved metadata is visible. Originals
-- have a separate permission. Signed URLs should be short-lived.
create policy gallery_objects_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'amora-gallery' and (
    (select public.can_manage_gallery()) or exists (
      select 1 from public.gallery_photos p
      join public.gallery_albums a on a.id = p.album_id
      where a.published and p.approved and
        (name = p.preview_path or (p.allow_download and name = p.original_path))
    )
  ));

-- Insert metadata in a draft before uploading. Keep deletes available to
-- privileged users even if a metadata row has already been removed.
create policy gallery_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'amora-gallery' and (select public.can_manage_gallery())
    and exists (select 1 from public.gallery_photos p where name in (p.preview_path, p.original_path)));
create policy gallery_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'amora-gallery' and (select public.can_manage_gallery()))
  with check (bucket_id = 'amora-gallery' and (select public.can_manage_gallery())
    and exists (select 1 from public.gallery_photos p where name in (p.preview_path, p.original_path)));
create policy gallery_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'amora-gallery' and (select public.can_manage_gallery()));

-- Apply after 001_core.sql and 002_gallery.sql on a fresh test project first.

create table public.portal_settings (
  singleton boolean primary key default true check (singleton),
  intake_enabled boolean not null default false
);
insert into public.portal_settings default values;
alter table public.portal_settings enable row level security;
revoke all on public.portal_settings from anon, authenticated;

create function public.intake_is_open() returns boolean
language sql stable security definer set search_path='' as $$
  select intake_enabled from public.portal_settings where singleton
$$;

-- Apply active-account and MFA requirements to the existing RPCs and policies.
create or replace function public.has_role(wanted text) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select auth.jwt()->>'aal') = 'aal2', false)
    and exists(select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
      where r.user_id=auth.uid() and r.role=wanted and p.status='active')
$$;

create function public.portal_roles() returns setof text
language sql stable security definer set search_path='' as $$
  select r.role from public.user_roles r join public.people p on p.auth_id=r.user_id
    where r.user_id=auth.uid() and p.status='active'
$$;

create function public.ensure_portal_profile() returns uuid
language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  select id into pid from public.people where auth_id=auth.uid();
  if found then return pid; end if;
  if not public.intake_is_open() then raise exception 'Account intake is closed'; end if;
  if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then
    raise exception 'Verify your email first';
  end if;
  insert into public.people(auth_id, full_name, kind, status) values(auth.uid(), 'Guest', 'guest', 'active')
    on conflict(auth_id) do nothing;
  select id into pid from public.people where auth_id=auth.uid();
  return pid;
end
$$;

create function public.save_portal_name(p_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.people set full_name=btrim(p_name) where id=public.my_person();
  if not found then raise exception 'Active profile required'; end if;
end
$$;

create function public.request_membership(p_full_name text,p_reason text,p_skills text) returns uuid
language plpgsql security definer set search_path='' as $$
declare pid uuid:=public.my_person(); result uuid;
begin
  if not public.intake_is_open() or not exists(select 1 from public.people where id=pid and kind='guest' for update) then raise exception 'Guest membership applications are unavailable'; end if;
  if p_full_name is null or p_reason is null or p_skills is null or length(btrim(p_full_name)) not between 1 and 150 or
     length(btrim(p_reason)) not between 1 and 2000 or length(btrim(p_skills)) not between 1 and 2000 then
    raise exception 'Complete all three questions';
  end if;
  insert into public.membership_applications(person_id,full_name,reason,skills)
    values(pid,btrim(p_full_name),btrim(p_reason),btrim(p_skills)) returning id into result;
  return result;
end
$$;

create or replace function public.review_membership(p_application uuid,p_approve boolean) returns void
language plpgsql security definer set search_path='' as $$
declare a public.membership_applications%rowtype;
begin
  if not (public.has_role('admin') or public.has_role('owner')) then raise exception 'Membership administrator required'; end if;
  select * into a from public.membership_applications where id=p_application for update;
  if not found or a.status<>'pending' or p_approve is null then raise exception 'Application is unavailable'; end if;
  if p_approve then
    update public.people p set kind='member',full_name=a.full_name where p.id=a.person_id and p.status='active'
      and p.kind='guest' and exists(select 1 from auth.users u where u.id=p.auth_id and u.email_confirmed_at is not null);
    if not found then raise exception 'An active, email-verified guest identity is required'; end if;
  end if;
  update public.membership_applications set status=case when p_approve then 'approved' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now() where id=a.id;
  insert into public.notifications(person_id,title,message) values(a.person_id,'Membership reviewed',
    case when p_approve then 'Your membership is active.' else 'Your application was not approved.' end);
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'membership_reviewed',a.id);
end
$$;

create table public.event_staff_assignments (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key(event_id,user_id)
);
alter table public.event_staff_assignments enable row level security;
revoke all on public.event_staff_assignments from anon, authenticated;
grant select on public.event_staff_assignments to authenticated;
create policy assigned_staff_read on public.event_staff_assignments for select to authenticated
  using ((user_id=auth.uid() and public.has_role('staff')) or public.has_role('admin') or public.has_role('owner'));

create function public.assign_event_staff(p_event uuid,p_person uuid,p_assign boolean) returns void
language plpgsql security definer set search_path='' as $$
declare staff_auth uuid;
begin
  if not (public.has_role('admin') or public.has_role('owner')) then raise exception 'Administrator required'; end if;
  select p.auth_id into staff_auth from public.people p join public.user_roles r on r.user_id=p.auth_id
    where p.id=p_person and p.status='active' and r.role='staff';
  if staff_auth is null then raise exception 'Active staff account required'; end if;
  if p_assign then
    insert into public.event_staff_assignments values(p_event,staff_auth) on conflict do nothing;
  else
    delete from public.event_staff_assignments where event_id=p_event and user_id=staff_auth;
  end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),case when p_assign then 'event_staff_assigned' else 'event_staff_removed' end,p_event);
end $$;

create function public.register_free_event(p_event uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare pid uuid:=public.my_person(); e public.events%rowtype; result uuid;
begin
  if not public.intake_is_open() or pid is null then raise exception 'Registration unavailable'; end if;
  select * into e from public.events where id=p_event for update;
  if not found or e.status<>'published' or e.price_tzs<>0 or (e.starts_at is not null and e.starts_at<=now())
    or not (e.guests_allowed or exists(select 1 from public.people where id=pid and kind='member')) then
    raise exception 'Registration unavailable';
  end if;
  select id into result from public.event_tickets where person_id=pid and event_id=e.id and revoked_at is null;
  if found then return result; end if;
  if (select count(*) from public.event_tickets where event_id=e.id and revoked_at is null)>=e.capacity then raise exception 'Event full'; end if;
  insert into public.event_tickets(person_id,event_id) values(pid,e.id) returning id into result;
  insert into public.notifications(person_id,title,message) values(pid,'Ticket available',
    'Download and save your QR ticket now. You will need to present it at the event entrance. Keep your ticket private and do not share it with anyone else.');
  return result;
end $$;

create function public.staff_scan(p_token uuid,p_event uuid,p_admit boolean default false)
returns table(result text, attendee text, event_name text)
language plpgsql security definer set search_path='' as $$
declare t public.event_tickets%rowtype; e public.events%rowtype;
begin
  if not (public.has_role('staff') and exists(select 1 from public.event_staff_assignments
     where event_id=p_event and user_id=auth.uid())) then raise exception 'Assigned event staff required'; end if;
  select * into e from public.events where id=p_event for share;
  select * into t from public.event_tickets where token=p_token for update;
  if not found then return query select 'invalid'::text,null::text,null::text; return; end if;
  if t.event_id<>p_event then return query select 'wrong_event'::text,null::text,null::text; return; end if;
  result := case when t.revoked_at is not null then 'revoked'
    when t.checked_in_at is not null then 'already_used'
    when e.status is distinct from 'published' then 'event_unavailable'
    when not exists(select 1 from public.people where id=t.person_id and status='active') then 'account_unavailable'
    when t.payment_id is not null and not exists(select 1 from public.payments where id=t.payment_id and status='verified') then 'payment_invalid'
    else 'eligible' end;
  if p_admit and result='eligible' then
    update public.event_tickets set checked_in_at=now(),checked_in_by=auth.uid() where id=t.id;
    insert into public.audit_logs(actor,action,target) values(auth.uid(),'ticket_checked_in',t.id);
    result:='admitted';
  end if;
  select full_name into attendee from public.people where id=t.person_id;
  event_name:=e.name;
  return next;
end $$;
create or replace function public.check_in(p_token uuid,p_event uuid) returns text
language sql security definer set search_path='' as $$select result from public.staff_scan(p_token,p_event,true)$$;

-- The older public submission function must also honor the intake lock.
alter function public.submit_payment(bigint,text,timestamptz,text,uuid,uuid) rename to submit_payment_internal;
revoke execute on function public.submit_payment_internal(bigint,text,timestamptz,text,uuid,uuid) from authenticated;
create function public.submit_payment(p_amount bigint,p_reference text,p_date timestamptz,p_purpose text,p_event uuid default null,p_campaign uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
begin
  if not public.intake_is_open() then raise exception 'Contribution intake is closed'; end if;
  if p_date is null or p_purpose is null or length(btrim(p_purpose)) not between 1 and 180 then raise exception 'Enter a valid contribution purpose and date'; end if;
  if exists(select 1 from public.payments where person_id=public.my_person() and created_at>now()-interval '1 minute'
    offset 4) then raise exception 'Try again in a minute'; end if;
  return public.submit_payment_internal(p_amount,p_reference,p_date,btrim(p_purpose),p_event,p_campaign);
end $$;

create function public.set_portal_account_status(p_person uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not (public.has_role('admin') or public.has_role('owner')) or p_status not in ('active','suspended') then raise exception 'Administrator required'; end if;
  update public.people p set status=p_status where id=p_person and p.auth_id is distinct from auth.uid()
    and not exists(select 1 from public.user_roles r where r.user_id=p.auth_id and (r.role='owner' or not public.has_role('owner')));
  if not found then raise exception 'Account cannot be changed'; end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'account_'||p_status,p_person);
end $$;

create function public.set_portal_role(p_person uuid,p_role text,p_assign boolean) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid;
begin
  if not public.has_role('owner') or p_role not in ('admin','treasurer','staff','it') then raise exception 'Owner required'; end if;
  select auth_id into uid from public.people where id=p_person and status='active';
  if uid is null then raise exception 'Active account required'; end if;
  if p_assign then insert into public.user_roles values(uid,p_role) on conflict do nothing;
  else delete from public.user_roles where user_id=uid and role=p_role; end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'role_'||p_role||case when p_assign then '_assigned' else '_removed' end,p_person);
end $$;

drop policy tickets_read on public.event_tickets;
create policy tickets_read on public.event_tickets for select to authenticated using(person_id=public.my_person());
drop policy payment_read on public.payments;
create policy payment_read on public.payments for select to authenticated using(person_id=public.my_person() or public.has_role('treasurer'));
drop policy ledger_read on public.ledger;
create policy ledger_read on public.ledger for select to authenticated using(public.has_role('treasurer'));
drop policy contribution_read on public.contributions;
create policy contribution_read on public.contributions for select to authenticated using(person_id=public.my_person() or public.has_role('treasurer'));

grant insert, update on public.events, public.campaigns to authenticated;
create policy event_admin_insert on public.events for insert to authenticated with check(public.has_role('admin') or public.has_role('owner'));
create policy event_admin_update on public.events for update to authenticated using(public.has_role('admin') or public.has_role('owner')) with check(public.has_role('admin') or public.has_role('owner'));
create policy campaign_admin_insert on public.campaigns for insert to authenticated with check(public.has_role('admin') or public.has_role('owner'));
create policy campaign_admin_update on public.campaigns for update to authenticated using(public.has_role('admin') or public.has_role('owner')) with check(public.has_role('admin') or public.has_role('owner'));

revoke all on function public.intake_is_open(),public.portal_roles(),public.ensure_portal_profile(),public.save_portal_name(text),
  public.request_membership(text,text,text),public.assign_event_staff(uuid,uuid,boolean),public.register_free_event(uuid),
  public.staff_scan(uuid,uuid,boolean), public.submit_payment(bigint,text,timestamptz,text,uuid,uuid),
  public.set_portal_account_status(uuid,text), public.set_portal_role(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.intake_is_open() to anon,authenticated;
grant execute on function public.portal_roles(),public.ensure_portal_profile(),public.save_portal_name(text),
  public.request_membership(text,text,text),public.assign_event_staff(uuid,uuid,boolean),public.register_free_event(uuid),
  public.staff_scan(uuid,uuid,boolean),public.submit_payment(bigint,text,timestamptz,text,uuid,uuid),
  public.set_portal_account_status(uuid,text),public.set_portal_role(uuid,text,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('payment-evidence','payment-evidence',false,4194304,array['image/jpeg','image/png','image/webp','application/pdf']);
create policy payment_evidence_upload on storage.objects for insert to authenticated with check (
  bucket_id='payment-evidence' and public.intake_is_open() and exists (
    select 1 from public.payments p where p.id::text||'/evidence'=name
      and p.person_id=public.my_person() and p.status='pending'
  )
);
create policy payment_evidence_read on storage.objects for select to authenticated using (
  bucket_id='payment-evidence' and exists(select 1 from public.payments p where p.id::text||'/evidence'=name
    and (p.person_id=public.my_person() or public.has_role('treasurer')))
);
create table public.event_suggestions (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id),
  title text not null check(length(btrim(title)) between 1 and 120), description text not null check(length(btrim(description)) between 1 and 2000),
  created_at timestamptz not null default now());
alter table public.event_suggestions enable row level security;
revoke all on public.event_suggestions from anon,authenticated;
grant select on public.event_suggestions to authenticated;
grant insert(person_id,title,description) on public.event_suggestions to authenticated;
create policy suggestion_create on public.event_suggestions for insert to authenticated with check(public.intake_is_open() and person_id=public.my_person());
create policy suggestion_read on public.event_suggestions for select to authenticated using(person_id=public.my_person() or public.has_role('admin') or public.has_role('owner'));

alter table public.people add column membership_token uuid not null default gen_random_uuid() unique;
-- Column grants keep membership verification tokens off the administrative directory.
revoke select on public.people from authenticated;
grant select(id,auth_id,full_name,kind,status,created_at) on public.people to authenticated;
create function public.own_membership_token() returns uuid
language sql stable security definer set search_path='' as $$
  select membership_token from public.people where id=public.my_person() and kind='member'
$$;

create function public.reverse_verified_payment(p_id uuid,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare paid public.payments%rowtype; cid uuid;
begin
  if not public.has_role('treasurer') or p_reason is null or length(btrim(p_reason)) not between 1 and 180 then raise exception 'Treasurer and reversal reason required'; end if;
  select * into paid from public.payments where id=p_id for update;
  if not found or paid.status<>'verified' then raise exception 'Only verified payments can be reversed'; end if;
  select id into strict cid from public.contributions where payment_id=p_id;
  if paid.event_id is not null then perform 1 from public.events where id=paid.event_id for update; end if;
  update public.payments set status='reversed',review_reason=btrim(p_reason),reviewed_at=now(),reviewed_by=auth.uid() where id=p_id;
  insert into public.ledger(contribution_id,kind,amount_tzs) values(cid,'reversal',-paid.amount_tzs);
  if paid.event_id is not null then
    -- Multi-payment admission depends on the remaining verified event total.
    update public.event_tickets t set revoked_at=now()
    where t.person_id=paid.person_id and t.event_id=paid.event_id and t.payment_id is not null and t.revoked_at is null
      and (t.payment_id=p_id or (select coalesce(sum(amount_tzs),0) from public.payments p where p.person_id=t.person_id and p.event_id=t.event_id and p.status='verified')
        < (select price_tzs from public.events where id=t.event_id));
  end if;
  insert into public.notifications(person_id,title,message) values(paid.person_id,'Contribution reversed',btrim(p_reason));
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'payment_reversed',p_id);
end $$;

create table public.expenses (
  id uuid primary key default gen_random_uuid(), title text not null check(length(btrim(title)) between 1 and 180),
  amount_tzs bigint not null check(amount_tzs between 1 and 1000000000), created_at timestamptz not null default now(),
  recorded_by uuid not null references auth.users(id), reviewed_by uuid references auth.users(id),
  status text not null default 'pending' check(status in ('pending','approved','rejected')));
alter table public.expenses enable row level security;
revoke all on public.expenses from anon,authenticated;
grant select on public.expenses to authenticated;
create policy expense_read on public.expenses for select to authenticated using(public.is_privileged());
alter table public.ledger add column expense_id uuid unique references public.expenses(id);

create function public.propose_expense(p_title text,p_amount bigint) returns uuid
language plpgsql security definer set search_path='' as $$ declare result uuid; begin
  if not public.has_role('treasurer') then raise exception 'Treasurer required'; end if;
  insert into public.expenses(title,amount_tzs,recorded_by) values(btrim(p_title),p_amount,auth.uid()) returning id into result;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'expense_proposed',result);
  return result;
end $$;
create function public.review_expense(p_id uuid,p_approve boolean) returns void
language plpgsql security definer set search_path='' as $$ declare entry public.expenses%rowtype; begin
  if p_approve is null or not (public.has_role('admin') or public.has_role('owner')) then raise exception 'Administrator required'; end if;
  update public.expenses set status=case when p_approve then 'approved' else 'rejected' end,reviewed_by=auth.uid()
    where id=p_id and status='pending' and recorded_by<>auth.uid() returning * into entry;
  if not found then raise exception 'Pending expense from another account required'; end if;
  if p_approve then insert into public.ledger(expense_id,kind,amount_tzs) values(entry.id,'expense',-entry.amount_tzs); end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'expense_reviewed',p_id);
end $$;

create function public.own_giving_progress() returns table(verified_count bigint, consecutive_months integer)
language sql stable security definer set search_path='' as $$
  with months as (select distinct date_trunc('month',verified_at at time zone 'Africa/Dar_es_Salaam') as period
    from public.contributions c join public.payments p on p.id=c.payment_id
    where c.person_id=public.my_person() and p.status='verified'),
  start_month as (select date_trunc('month',now() at time zone 'Africa/Dar_es_Salaam') as current_month),
  candidates as (select start_month.current_month - make_interval(months=>n + case when exists(select 1 from months where period=start_month.current_month) then 0 else 1 end) as period,n
    from start_month cross join generate_series(0,119) as n)
  select (select count(*) from public.contributions c join public.payments p on p.id=c.payment_id where c.person_id=public.my_person() and p.status='verified'),
    coalesce((select min(n) from candidates c where not exists(select 1 from months m where m.period=c.period)),120)
$$;

create function public.verify_document(p_kind text,p_token uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select case p_kind
    when 'member' then exists(select 1 from public.people where membership_token=p_token and kind='member' and status='active')
    when 'receipt' then exists(select 1 from public.receipts r join public.contributions c on c.id=r.contribution_id
      join public.payments p on p.id=c.payment_id where r.id=p_token and p.status='verified')
    else false
  end
$$;

revoke all on function public.own_membership_token(),public.reverse_verified_payment(uuid,text),public.propose_expense(text,bigint),
  public.review_expense(uuid,boolean),public.own_giving_progress(),public.verify_document(text,uuid) from public,anon,authenticated;
grant execute on function public.own_membership_token(),public.reverse_verified_payment(uuid,text),public.propose_expense(text,bigint),
  public.review_expense(uuid,boolean),public.own_giving_progress() to authenticated;
grant execute on function public.verify_document(text,uuid) to anon,authenticated;

create function public.community_admin() returns boolean
language sql stable set search_path='' as $$select public.has_role('admin') or public.has_role('owner')$$;
revoke all on function public.community_admin() from public;
grant execute on function public.community_admin() to anon,authenticated;

create table public.announcements (
  id uuid primary key default gen_random_uuid(), title text not null check(length(btrim(title)) between 1 and 120),
  message text not null check(length(btrim(message)) between 1 and 4000), published boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.assigned_tasks (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id),
  title text not null check(length(btrim(title)) between 1 and 160),
  done_at timestamptz,created_at timestamptz not null default now()
);
create table public.support_requests (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id),
  subject text not null check(length(btrim(subject)) between 1 and 140), message text not null check(length(btrim(message)) between 1 and 3000),
  response text check(length(response)<=3000), closed_at timestamptz,created_at timestamptz not null default now()
);
create table public.polls (
  id uuid primary key default gen_random_uuid(), question text not null check(length(btrim(question)) between 1 and 180),
  choices text[] not null check(cardinality(choices) between 2 and 8),
  closes_at timestamptz not null check(closes_at>created_at),created_at timestamptz not null default now()
);
create table public.ballots (
  poll_id uuid not null references public.polls(id), person_id uuid not null references public.people(id),
  choice integer not null check(choice between 1 and 8), primary key(poll_id,person_id)
);
alter table public.announcements enable row level security;
alter table public.assigned_tasks enable row level security;
alter table public.support_requests enable row level security;
alter table public.polls enable row level security;
alter table public.ballots enable row level security;
revoke all on public.announcements,public.assigned_tasks,public.support_requests,public.polls,public.ballots from anon,authenticated;
grant select on public.announcements to anon,authenticated;
grant select on public.assigned_tasks, public.support_requests, public.polls, public.ballots to authenticated;
grant insert(title,message,published) on public.announcements to authenticated;
grant update(published) on public.announcements to authenticated;
grant insert(person_id,title) on public.assigned_tasks to authenticated;
grant insert(person_id,subject,message) on public.support_requests to authenticated;
grant insert(question,choices,closes_at) on public.polls to authenticated;
create policy read_announcements on public.announcements for select to anon,authenticated using(published or public.community_admin());
create policy add_announcement on public.announcements for insert to authenticated with check(public.community_admin());
create policy update_announcement on public.announcements for update to authenticated using(public.community_admin()) with check(public.community_admin());
create policy read_tasks on public.assigned_tasks for select to authenticated using(person_id=public.my_person() or public.community_admin());
create policy add_tasks on public.assigned_tasks for insert to authenticated with check(public.community_admin());
create policy read_support on public.support_requests for select to authenticated using(person_id=public.my_person() or public.community_admin());
create policy add_support on public.support_requests for insert to authenticated with check(public.intake_is_open() and person_id=public.my_person());
create policy read_polls on public.polls for select to authenticated using(public.community_admin() or exists(select 1 from public.people where id=public.my_person() and kind='member'));
create policy add_poll on public.polls for insert to authenticated with check(public.community_admin());
create policy read_ballots on public.ballots for select to authenticated using(person_id=public.my_person());

create function public.complete_assigned_task(p_task uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.assigned_tasks set done_at=now() where id=p_task and person_id=public.my_person() and done_at is null;
  if not found then raise exception 'Open assigned task required'; end if;
end $$;

create function public.answer_support(p_request uuid,p_response text) returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  if not public.community_admin() or p_response is null or length(btrim(p_response)) not between 1 and 3000 then raise exception 'Administrator response required'; end if;
  update public.support_requests set response=btrim(p_response),closed_at=now() where id=p_request and closed_at is null returning person_id into pid;
  if not found then raise exception 'Open support request required'; end if;
  insert into public.notifications(person_id,title,message) values(pid,'Support response available','View the response in Community.');
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'support_resolved',p_request);
end $$;

create function public.cast_ballot(p_poll uuid,p_choice integer) returns void language plpgsql security definer set search_path='' as $$
declare pid uuid:=public.my_person(); poll public.polls%rowtype;
begin
  if not exists(select 1 from public.people where id=pid and kind='member') then raise exception 'Active membership required'; end if;
  select * into poll from public.polls where id=p_poll for share;
  if not found or now()>=poll.closes_at or p_choice is null or p_choice not between 1 and cardinality(poll.choices) then raise exception 'Vote unavailable'; end if;
  insert into public.ballots values(p_poll,pid,p_choice);
end $$;
create function public.poll_results(p_poll uuid) returns table(choice integer,total bigint)
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.community_admin() then raise exception 'Administrator required'; end if;
  return query select b.choice,count(*) from public.ballots b where b.poll_id=p_poll group by b.choice order by b.choice;
end $$;
revoke all on function public.complete_assigned_task(uuid),public.answer_support(uuid,text),public.cast_ballot(uuid,integer),public.poll_results(uuid) from public,anon,authenticated;
grant execute on function public.complete_assigned_task(uuid),public.answer_support(uuid,text),public.cast_ballot(uuid,integer),public.poll_results(uuid) to authenticated;

alter table public.portal_settings add column giving_certificate_months integer not null default 6 check(giving_certificate_months between 2 and 60);
create table public.issued_certificates (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id),
  title text not null check(length(btrim(title)) between 1 and 160),
  recipient_name text not null, signer text not null check(length(btrim(signer)) between 1 and 160),
  issued_by uuid not null references auth.users(id), issued_at timestamptz not null default now(), revoked_at timestamptz
);
create unique index active_certificate_title on public.issued_certificates(person_id,lower(title)) where revoked_at is null;
create table public.member_gifts (
  id uuid primary key default gen_random_uuid(), person_id uuid not null references public.people(id),
  title text not null check(length(btrim(title)) between 1 and 160),
  issued_at timestamptz not null default now(), collected_at timestamptz
);
alter table public.issued_certificates enable row level security;
alter table public.member_gifts enable row level security;
revoke all on public.issued_certificates,public.member_gifts from anon,authenticated;
grant select on public.issued_certificates,public.member_gifts to authenticated;
grant insert(person_id,title) on public.member_gifts to authenticated;
create policy certificate_read on public.issued_certificates for select to authenticated using(person_id=public.my_person() or public.community_admin());
create policy gift_read on public.member_gifts for select to authenticated using(person_id=public.my_person() or public.community_admin());
create policy gift_allocate on public.member_gifts for insert to authenticated with check(public.community_admin() and exists(select 1 from public.people where id=person_id and kind='member' and status='active'));

create function public.giving_certificate_goal() returns integer
language sql stable security definer set search_path='' as $$select giving_certificate_months from public.portal_settings where singleton$$;
create function public.set_giving_certificate_goal(p_months integer) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.has_role('owner') then raise exception 'Owner required'; end if;
  update public.portal_settings set giving_certificate_months=p_months where singleton;
  insert into public.audit_logs(actor,action) values(auth.uid(),'certificate_criteria_updated');
end $$;

create function public.issue_certificate(p_person uuid,p_title text,p_signer text) returns uuid
language plpgsql security definer set search_path='' as $$
declare recipient text; result uuid;
begin
  if not public.has_role('owner') then raise exception 'Owner approval required'; end if;
  select full_name into recipient from public.people where id=p_person and kind='member' and status='active';
  if not found then raise exception 'Active member required'; end if;
  insert into public.issued_certificates(person_id,title,recipient_name,signer,issued_by)
    values(p_person,btrim(p_title),recipient,btrim(p_signer),auth.uid()) returning id into result;
  insert into public.notifications(person_id,title,message) values(p_person,'Certificate available','Open Membership to save your certificate.');
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'certificate_issued',result);
  return result;
end $$;
create function public.revoke_certificate(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.has_role('owner') then raise exception 'Owner approval required'; end if;
  update public.issued_certificates set revoked_at=now() where id=p_id and revoked_at is null;
  if not found then raise exception 'Active certificate required'; end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'certificate_revoked',p_id);
end $$;
create function public.collect_gift(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.community_admin() then raise exception 'Administrator required'; end if;
  update public.member_gifts set collected_at=now() where id=p_id and collected_at is null;
  if not found then raise exception 'Uncollected gift required'; end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'gift_collected',p_id);
end $$;

create or replace function public.verify_document(p_kind text,p_token uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select case p_kind
    when 'member' then exists(select 1 from public.people where membership_token=p_token and kind='member' and status='active')
    when 'receipt' then exists(select 1 from public.receipts r join public.contributions c on c.id=r.contribution_id
      join public.payments p on p.id=c.payment_id where r.id=p_token and p.status='verified')
    when 'certificate' then exists(select 1 from public.issued_certificates where id=p_token and revoked_at is null)
    else false
  end
$$;

revoke all on function public.giving_certificate_goal(),public.set_giving_certificate_goal(integer), public.issue_certificate(uuid,text,text),public.revoke_certificate(uuid),public.collect_gift(uuid) from public,anon,authenticated;
grant execute on function public.giving_certificate_goal(),public.set_giving_certificate_goal(integer), public.issue_certificate(uuid,text,text),public.revoke_certificate(uuid),public.collect_gift(uuid) to authenticated;

create schema if not exists amora_private;
revoke all on schema amora_private from public,anon,authenticated;
create function amora_private.valid_session() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from auth.sessions s
    where s.user_id=auth.uid() and s.id=case
      when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (auth.jwt()->>'session_id')::uuid end
      and (s.not_after is null or s.not_after>now())
  )
$$;
revoke all on function amora_private.valid_session() from public,anon,authenticated;

create or replace function public.has_role(wanted text) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'aal'='aal2',false)
    and amora_private.valid_session()
    and exists(select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
      where r.user_id=auth.uid() and r.role=wanted and p.status='active')
$$;
create or replace function public.my_person() returns uuid
language sql stable security definer set search_path='' as $$
  select id from public.people where auth_id=auth.uid() and status='active' and amora_private.valid_session()
$$;
create or replace function public.portal_roles() returns setof text
language sql stable security definer set search_path='' as $$
  select r.role from public.user_roles r join public.people p on p.auth_id=r.user_id
    where r.user_id=auth.uid() and p.status='active' and amora_private.valid_session()
$$;

create function public.portal_session_is_valid() returns boolean
language sql stable security definer set search_path='' as $$select amora_private.valid_session()$$;
revoke all on function public.portal_session_is_valid() from public,anon,authenticated;
grant execute on function public.portal_session_is_valid() to authenticated;

drop policy people_read on public.people;
create policy people_read on public.people for select to authenticated
  using((auth_id=auth.uid() and (select public.portal_session_is_valid())) or public.is_privileged());
drop policy role_read on public.user_roles;
create policy role_read on public.user_roles for select to authenticated
  using((user_id=auth.uid() and (select public.portal_session_is_valid())) or public.has_role('owner'));

alter function public.ensure_portal_profile() rename to ensure_portal_profile_internal;
revoke all on function public.ensure_portal_profile_internal() from public,anon,authenticated;
create function public.ensure_portal_profile() returns uuid
language plpgsql security definer set search_path='' as $$
begin
  if not amora_private.valid_session() then raise exception 'An active sign-in session is required'; end if;
  return public.ensure_portal_profile_internal();
end $$;
revoke all on function public.ensure_portal_profile() from public,anon,authenticated;
grant execute on function public.ensure_portal_profile() to authenticated;
commit;