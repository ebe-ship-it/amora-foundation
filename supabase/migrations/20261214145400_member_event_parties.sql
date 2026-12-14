begin;
create table amora_private.member_event_orders(
  proof_id uuid primary key references public.payment_proofs(id),
  sponsor_id uuid not null references public.people(id),
  event_id uuid not null references public.events(id),
  includes_member boolean not null,
  guest_names text[] not null,
  unit_tzs bigint not null check(unit_tzs between 1 and 1000000000),
  seats integer generated always as (cardinality(guest_names)+includes_member::integer) stored check(seats between 1 and 11),
  sent_at timestamptz,
  sent_by uuid references auth.users(id),
  check(cardinality(guest_names) between 0 and 10),
  check(unit_tzs*(cardinality(guest_names)+includes_member::integer)<=1000000000),
  check((sent_at is null)=(sent_by is null))
);
alter table amora_private.member_event_orders enable row level security;
revoke all on amora_private.member_event_orders from public,anon,authenticated;
create index member_event_orders_sponsor_event on amora_private.member_event_orders(sponsor_id,event_id);
create index member_event_orders_waiting_by_event on amora_private.member_event_orders(event_id) where sent_at is null;
create index member_event_tickets_by_payment on public.event_tickets(payment_id) where payment_id is not null;

create function amora_private.party_seats_booked(p_event uuid) returns bigint
language sql stable security definer set search_path='' as $$
select (select count(*) from public.event_tickets t where t.event_id=p_event and t.revoked_at is null)
 + (select coalesce(sum(o.seats),0) from amora_private.member_event_orders o join public.payments p on p.id=o.proof_id
 where o.event_id=p_event and o.sent_at is null and p.status='verified')
$$;
revoke execute on function amora_private.party_seats_booked(uuid) from public,anon,authenticated;

create function public.quote_member_event_party(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare who uuid:=public.my_person(); ev public.events%rowtype; ticket public.event_tickets%rowtype; pending jsonb;
begin
 if public.portal_session_is_valid() is not true or not exists(select 1 from public.people where id=who and kind='member' and status='active' and not must_change_password) then raise exception 'Member access required'; end if;
 if not public.member_payments_open() then raise exception 'Member payments are closed'; end if;
 select * into ev from public.events where id=p_event and status='published' and price_tzs>0 and (starts_at is null or starts_at>now());
 if not found then raise exception 'This event is not taking new paid bookings'; end if;
 select * into ticket from public.event_tickets where person_id=who and event_id=ev.id;
 if found and ticket.revoked_at is not null then raise exception 'Contact AMORA about your previous ticket before paying again'; end if;
 select jsonb_build_object('includes_member',o.includes_member,'guest_names',o.guest_names,'unit_tzs',o.unit_tzs,'expected_total',o.seats*o.unit_tzs,
   'status',case when p.status='verified' then 'ready' else f.status end) into pending
 from amora_private.member_event_orders o join public.payment_proofs f on f.id=o.proof_id left join public.payments p on p.id=o.proof_id
 where o.sponsor_id=who and o.event_id=ev.id and o.sent_at is null and (f.status in ('uploading','submitted','clarification') or p.status='verified')
 order by f.created_at desc limit 1;
 return jsonb_build_object('includes_member',ticket.id is null,'guests_allowed',ev.guests_allowed,'unit_tzs',ev.price_tzs,'available',greatest(0,ev.capacity-amora_private.party_seats_booked(ev.id)),'pending',pending);
end $$;
revoke execute on function public.quote_member_event_party(uuid) from public,anon;
grant execute on function public.quote_member_event_party(uuid) to authenticated;

create function public.reserve_member_event_party(p_person uuid,p_hash text,p_event uuid,p_guests text[],p_expected bigint,p_include_member boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare ev public.events%rowtype; ticket public.event_tickets%rowtype; party amora_private.member_event_orders%rowtype; pr public.payment_proofs%rowtype;
 packet jsonb; clean_names text[]; nm text; who text; includes boolean; seats integer; n integer;
begin
 if not public.member_payments_open() then raise exception 'Member payments are closed'; end if;
 select full_name into who from public.people where id=p_person and kind='member' and status='active' and not must_change_password;
 if who is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_guests is null or cardinality(p_guests)>10 or p_include_member is null then raise exception 'Invalid event booking'; end if;
 select coalesce(array_agg(regexp_replace(btrim(v),'[[:space:]]+',' ','g') order by ord),'{}') into clean_names from unnest(p_guests) with ordinality as names(v,ord);
 foreach nm in array clean_names loop
   if nm is null or length(nm) not between 2 and 90 or nm ~ '[[:cntrl:]]' or lower(nm)=lower(regexp_replace(btrim(who),'[[:space:]]+',' ','g')) then raise exception 'Enter a different full name for each guest';end if;
 end loop;
 select count(distinct lower(v)) into n from unnest(clean_names) v;
 if n<>cardinality(clean_names) then raise exception 'Each guest must have a different name in this booking';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_person::text,17));
 select * into pr from public.payment_proofs where fingerprint=p_hash;
 if found then
   select * into party from amora_private.member_event_orders where proof_id=pr.id;
   if pr.person_id=p_person and pr.event_id=p_event and party.guest_names=clean_names and party.includes_member=p_include_member and party.unit_tzs*party.seats=p_expected then
     return jsonb_build_object('id',pr.id,'status',pr.status);
   end if;
   raise exception 'This receipt is already attached to another submission. Do not pay again';
 end if;
 select * into ev from public.events where id=p_event for update;
 if not found or ev.status<>'published' or ev.price_tzs<=0 or (ev.starts_at is not null and ev.starts_at<=now()) then raise exception 'This event is not taking new paid bookings';end if;
 if cardinality(clean_names)>0 and not ev.guests_allowed then raise exception 'Guests are not enabled for this event';end if;
 select * into ticket from public.event_tickets where person_id=p_person and event_id=ev.id;
 if found and ticket.revoked_at is not null then raise exception 'Contact AMORA about the previous ticket before paying again'; end if;
 includes:=ticket.id is null;
 seats:=cardinality(clean_names)+includes::integer;
 if includes is distinct from p_include_member or seats<1 or p_expected is distinct from seats*ev.price_tzs then raise exception 'The ticket total changed. Refresh the amount before submitting; do not pay again';end if;
 if ev.capacity-amora_private.party_seats_booked(ev.id)<seats then raise exception 'Not enough tickets are available. If you already transferred, contact AMORA before paying again'; end if;
 if exists(select 1 from amora_private.member_event_orders o join public.payment_proofs x on x.id=o.proof_id left join public.payments p on p.id=o.proof_id where o.sponsor_id=p_person and o.event_id=ev.id and o.sent_at is null and (x.status in ('uploading','submitted','clarification') or p.status='verified')) then raise exception 'A booking is already in progress for this event';end if;
 if exists(select 1 from amora_private.member_event_orders o join public.payments p on p.id=o.proof_id cross join lateral unnest(o.guest_names) oldname join unnest(clean_names) newname on lower(oldname)=lower(newname)
 where o.sponsor_id=p_person and o.event_id=ev.id and p.status='verified') then raise exception 'One of these guests already has a booking with you for this event';end if;
 packet:=public.reserve_payment_proof(p_person,p_hash,p_event,null);
 insert into amora_private.member_event_orders(proof_id,sponsor_id,event_id,includes_member,guest_names,unit_tzs)
 values((packet->>'id')::uuid,p_person,p_event,includes,clean_names,ev.price_tzs);
 return packet;
end $$;
revoke execute on function public.reserve_member_event_party(uuid,text,uuid,text[],bigint,boolean) from public,anon,authenticated;
grant execute on function public.reserve_member_event_party(uuid,text,uuid,text[],bigint,boolean) to service_role;

create function amora_private.guard_verified_party() returns trigger
language plpgsql security definer set search_path='' as $$
declare o amora_private.member_event_orders%rowtype; ev public.events%rowtype; reference_key text;
begin
 if new.status='verified' and old.status is distinct from 'verified' then
  reference_key:=upper(regexp_replace(new.reference,'[^A-Za-z0-9]','','g'));
  if reference_key<>'' then
   perform pg_advisory_xact_lock(hashtextextended(reference_key,164));
   if exists(select 1 from public.payments p where p.id<>new.id and p.status in ('verified','reversed') and upper(regexp_replace(p.reference,'[^A-Za-z0-9]','','g'))=reference_key) then raise exception 'This transfer reference is already recorded';end if;
  end if;
  select * into o from amora_private.member_event_orders where proof_id=new.id;
  if found then
   if new.person_id<>o.sponsor_id or new.event_id is distinct from o.event_id or new.campaign_id is not null or new.amount_tzs<>o.unit_tzs*o.seats or new.reference !~ '^[A-Z0-9]{6,35}$' then
     raise exception 'Confirm the exact group total and original M-Pesa transaction ID';end if;
   select * into ev from public.events where id=o.event_id for update;
   if ev.status<>'published' or (ev.starts_at is not null and ev.starts_at<=now()) or (cardinality(o.guest_names)>0 and not ev.guests_allowed)
      or ev.capacity-amora_private.party_seats_booked(ev.id)<o.seats then raise exception 'This booking cannot be confirmed: event availability changed';end if;
   if o.includes_member and exists(select 1 from public.event_tickets where person_id=o.sponsor_id and event_id=ev.id) then raise exception 'This member already has a ticket record for the event';end if;
  end if;
 elsif new.status='reversed' and old.status='verified' and exists(select 1 from amora_private.member_event_orders where proof_id=new.id) then
   update public.event_tickets set revoked_at=now() where payment_id=new.id and revoked_at is null;
 end if;
 return new;
end $$;
revoke execute on function amora_private.guard_verified_party() from public,anon,authenticated;
create trigger guard_verified_party before update of status on public.payments for each row execute function amora_private.guard_verified_party();

create function amora_private.keep_party_capacity() returns trigger
language plpgsql security definer set search_path='' as $$
declare cap integer;
begin
 if tg_table_name='events' then
   if new.capacity<old.capacity and new.capacity<amora_private.party_seats_booked(old.id) then raise exception 'Capacity cannot be lower than issued tickets and verified bookings';end if;
 elsif new.revoked_at is null and not exists(select 1 from public.event_tickets where person_id=new.person_id and event_id=new.event_id) then
   select capacity into cap from public.events where id=new.event_id for update;
   if exists(select 1 from amora_private.member_event_orders o join public.payments p on p.id=o.proof_id
     where o.event_id=new.event_id and o.sponsor_id=new.person_id and o.includes_member and o.sent_at is null and p.status='verified') then
     raise exception 'Treasury must send the member’s reserved ticket';
   end if;
   if amora_private.party_seats_booked(new.event_id)>=cap then raise exception 'The event has no unreserved seats';end if;
 end if;
 return new;
end $$;
revoke execute on function amora_private.keep_party_capacity() from public,anon,authenticated;
create trigger keep_party_ticket_capacity before insert on public.event_tickets for each row execute function amora_private.keep_party_capacity();
create trigger keep_party_event_capacity before update of capacity on public.events for each row execute function amora_private.keep_party_capacity();

create function public.treasurer_event_parties() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if public.has_role('treasurer') is not true then raise exception 'Treasurer access required';end if;
 return coalesce((select jsonb_agg(q order by q.created_at) from (
  select o.proof_id,o.sponsor_id,o.event_id,e.name as event_name,o.guest_names,o.includes_member,o.unit_tzs,o.seats,o.seats*o.unit_tzs as expected_total,
   case when p.status='verified' then 'ready' else f.status end as stage,f.created_at
   from amora_private.member_event_orders o join public.payment_proofs f on f.id=o.proof_id join public.events e on e.id=o.event_id
   left join public.payments p on p.id=o.proof_id
   where o.sent_at is null and (f.status in ('submitted','clarification') or p.status='verified')
 ) q),'[]'::jsonb);
end $$;
revoke execute on function public.treasurer_event_parties() from public,anon;
grant execute on function public.treasurer_event_parties() to authenticated;

create function public.send_member_event_tickets(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o amora_private.member_event_orders%rowtype; p public.payments%rowtype; ev public.events%rowtype; holder uuid; nm text;
begin
 if public.has_role('treasurer') is not true then raise exception 'Treasurer access required';end if;
 select * into p from public.payments where id=p_id for update;
 if not found or p.status<>'verified' then raise exception 'Verify the payment before sending tickets';end if;
 select * into o from amora_private.member_event_orders where proof_id=p_id for update;
 if not found or p.person_id<>o.sponsor_id or p.event_id is distinct from o.event_id or p.amount_tzs<>o.seats*o.unit_tzs then raise exception 'Verified booking not found';end if;
 if o.sponsor_id=public.my_person() then raise exception 'Another treasurer must send your tickets';end if;
 if o.sent_at is not null then return jsonb_build_object('count',o.seats,'already_sent',true);end if;
 if not exists(select 1 from public.people where id=o.sponsor_id and status='active' and kind='member') then raise exception 'The member account is unavailable';end if;
 select * into ev from public.events where id=o.event_id for update;
 if ev.status<>'published' or (ev.starts_at is not null and ev.starts_at<=now()) or (cardinality(o.guest_names)>0 and not ev.guests_allowed) then raise exception 'This event is no longer taking this booking';end if;
 if not o.includes_member and not exists(select 1 from public.event_tickets where person_id=o.sponsor_id and event_id=o.event_id and revoked_at is null) then raise exception 'The member’s own ticket is no longer active';end if;
 update amora_private.member_event_orders set sent_at=now(),sent_by=auth.uid() where proof_id=p_id;
 if o.includes_member then
   insert into public.event_tickets(person_id,event_id,payment_id) values(o.sponsor_id,o.event_id,o.proof_id);
 end if;
 foreach nm in array o.guest_names loop
   insert into public.people(kind,status,full_name,must_change_password) values('guest','active',nm,false) returning id into holder;
   insert into public.event_tickets(person_id,event_id,payment_id) values(holder,o.event_id,o.proof_id);
 end loop;
 insert into public.notifications(person_id,title,message) values(o.sponsor_id,'Your event tickets are ready','Treasury sent '||o.seats||' ticket(s) for '||ev.name||'. Open My tickets to view or download each privately.');
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'member_event_tickets_sent',p_id);
 return jsonb_build_object('count',o.seats,'already_sent',false);
end $$;
revoke execute on function public.send_member_event_tickets(uuid) from public,anon;
grant execute on function public.send_member_event_tickets(uuid) to authenticated;

create function public.my_sponsored_event_tickets() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare who uuid:=public.my_person();
begin
 if public.portal_session_is_valid() is not true or not exists(select 1 from public.people where id=who and kind='member' and status='active' and not must_change_password) then raise exception 'Member access required';end if;
 return coalesce((select jsonb_agg(q order by q.starts_at,q.attendee) from (
   select t.id,t.event_id,t.revoked_at,t.checked_in_at,case when t.revoked_at is null and p.status='verified' then t.token end as token,
     pe.full_name as attendee,e.name as event_name,e.starts_at,e.venue
   from amora_private.member_event_orders o join public.event_tickets t on t.payment_id=o.proof_id
   join public.payments p on p.id=o.proof_id join public.people pe on pe.id=t.person_id join public.events e on e.id=t.event_id
   where o.sponsor_id=who and o.sent_at is not null and t.person_id<>who
 ) q),'[]'::jsonb);
end $$;
revoke execute on function public.my_sponsored_event_tickets() from public,anon;
grant execute on function public.my_sponsored_event_tickets() to authenticated;

create function public.my_event_orders() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare who uuid:=public.my_person();
begin
 if public.portal_session_is_valid() is not true or who is null then raise exception 'Member access required';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('proof_id',o.proof_id,'event_name',e.name,'expected_total',o.seats*o.unit_tzs,'seats',o.seats,'status',
 case when p.status='reversed' then 'reversed' when o.sent_at is not null then 'sent' when p.status='verified' then 'ready' else f.status end) order by f.created_at desc)
 from amora_private.member_event_orders o join public.payment_proofs f on f.id=o.proof_id left join public.payments p on p.id=o.proof_id join public.events e on e.id=o.event_id
 where o.sponsor_id=who),'[]'::jsonb);
end $$;
revoke execute on function public.my_event_orders() from public,anon;
grant execute on function public.my_event_orders() to authenticated;
CREATE OR REPLACE FUNCTION public.verify_payment_checked_internal(p_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.payments%rowtype; c uuid; e public.events%rowtype; paid bigint;
begin
 if public.has_role('treasurer') is not true then raise exception 'Treasurer required'; end if;
 select * into p from public.payments where id=p_id for update;
 if not found or p.status<>'pending' then raise exception 'Payment is not pending';end if;
 update public.payments set status='verified',reviewed_by=auth.uid(),reviewed_at=now() where id=p_id;
 insert into public.contributions(payment_id,person_id,amount_tzs) values(p.id,p.person_id,p.amount_tzs) returning id into c;
 insert into public.ledger(contribution_id,kind,amount_tzs) values(c,'income',p.amount_tzs);
 insert into public.receipts(contribution_id) values(c);
 if p.event_id is not null and not exists(select 1 from amora_private.member_event_orders where proof_id=p_id) then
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
end$function$;

commit;
