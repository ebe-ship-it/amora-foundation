-- Guest proof intake: no Auth accounts, no financial approval at submission.
-- New RPCs are callable only by the existing service-side Edge Function.
create or replace function public.guest_booking_options()
returns jsonb language sql stable security definer set search_path to '' as $$
 select jsonb_build_object('open',coalesce(public.intake_is_open() and d->>'confirmed'='true' and nullif(d->>'number','') is not null and nullif(d->>'recipient','') is not null,false),
 'destination',case when public.intake_is_open() and d->>'confirmed'='true' then d else null end,
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'price_tzs',e.price_tzs,'venue',e.venue,'starts_at',e.starts_at) order by e.starts_at nulls last,e.id)
 from public.events e where e.status='published' and e.guests_allowed and e.price_tzs>0 and (e.starts_at is null or e.starts_at>now())
 and (select count(*) from public.event_tickets t where t.event_id=e.id and t.revoked_at is null)<e.capacity),'[]'::jsonb))
 from (select amora_private.payment_destination() d) x;
$$;

create or replace function public.guest_access_status(p_hash text)
returns jsonb language sql stable security definer set search_path to '' as $$
 select coalesce((select jsonb_build_object('name',pe.full_name,'payment',q.id,'amount',coalesce(p.amount_tzs,q.suggested_amount_tzs,e.price_tzs),'status',case when q.status='submitted' then 'pending' when q.status='verified' then coalesce(p.status,q.status) else q.status end,'reason',q.review_reason,'event',e.name,'date',e.starts_at,
 'receipt',case when p.status='verified' then r.id end,'ticket',case when p.status='verified' and t.revoked_at is null then t.token end,'ticket_id',case when p.status='verified' and t.revoked_at is null then t.id end,'checked_in',t.checked_in_at is not null)
 from amora_private.guest_claims g join public.people pe on pe.id=g.person_id join public.payment_proofs q on q.person_id=pe.id join public.events e on e.id=q.event_id
 left join public.payments p on p.id=q.id left join public.contributions c on c.payment_id=p.id left join public.receipts r on r.contribution_id=c.id
 left join public.event_tickets t on t.person_id=pe.id and t.event_id=e.id
 where g.token_hash=p_hash and pe.status='active' and q.status<>'uploading' order by q.created_at desc limit 1),
 public.guest_payment_status(p_hash));
$$;

create or replace function public.reserve_guest_booking(p_hash text,p_payload text,p_event uuid,p_fingerprint text,p_destination jsonb)
returns uuid language plpgsql security definer set search_path to '' as $$
begin
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_payload is null or p_payload !~ '^[a-f0-9]{64}$' or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then raise exception 'Invalid request';end if;
 if public.intake_is_open() is distinct from true or p_destination is distinct from amora_private.payment_destination() or p_destination->>'confirmed' is distinct from 'true' then raise exception 'Payment instructions changed or intake closed';end if;
 if not exists(select 1 from public.events e where e.id=p_event and e.status='published' and e.guests_allowed and e.price_tzs>0 and (e.starts_at is null or e.starts_at>now()) and (select count(*) from public.event_tickets t where t.event_id=e.id and t.revoked_at is null)<e.capacity) then raise exception 'Event unavailable';end if;
 if exists(select 1 from public.payment_proofs where fingerprint=p_fingerprint) then raise exception 'Evidence already submitted';end if;
 perform pg_advisory_xact_lock(631497284923045124::bigint);
 if not exists(select 1 from amora_private.guest_uploads where reference_hash=p_hash) and (select count(*) from amora_private.guest_uploads where touched_at>now()-interval '1 hour')>=60 then raise exception 'Guest upload limit reached';end if;
 return public.reserve_guest_evidence(p_hash,p_payload);
end $$;

create or replace function public.finish_guest_booking(p_name text,p_event uuid,p_payment uuid,p_hash text,p_payload text,p_fingerprint text,p_destination jsonb,p_price bigint)
returns uuid language plpgsql security definer set search_path to '' as $$
declare pid uuid; ev public.events%rowtype;
begin
 perform 1 from amora_private.guest_uploads u where u.id=p_payment and u.reference_hash=p_hash and u.payload_hash=p_payload and u.retired_at is null for update;
 if not found then raise exception 'Upload reservation unavailable';end if;
 if exists(select 1 from public.payment_proofs q join amora_private.guest_claims g on g.person_id=q.person_id where q.id=p_payment and g.token_hash=p_hash) then return p_payment;end if;
 if p_name is null or length(btrim(p_name)) not between 1 and 150 or p_fingerprint is null or p_fingerprint !~ '^[a-f0-9]{64}$' then raise exception 'Invalid submission';end if;
 if public.intake_is_open() is distinct from true or p_destination is distinct from amora_private.payment_destination() or p_destination->>'confirmed' is distinct from 'true' then raise exception 'Payment instructions changed or intake closed';end if;
 select * into ev from public.events where id=p_event for update;
 if not found or ev.status<>'published' or not ev.guests_allowed or ev.price_tzs<=0 or ev.price_tzs is distinct from p_price or (ev.starts_at is not null and ev.starts_at<=now()) or (select count(*) from public.event_tickets where event_id=ev.id and revoked_at is null)>=ev.capacity then raise exception 'Event unavailable or price changed';end if;
 if not exists(select 1 from storage.objects where bucket_id='payment-evidence' and name=p_payment::text||'/evidence') then raise exception 'Evidence required';end if;
 insert into public.people(full_name,kind,status) values(btrim(p_name),'guest','active') returning id into pid;
 insert into amora_private.guest_claims(person_id,token_hash) values(pid,p_hash);
 insert into public.payment_proofs(id,person_id,purpose,event_id,fingerprint,status,suggested_amount_tzs) values(p_payment,pid,'Guest admission',p_event,p_fingerprint,'submitted',ev.price_tzs);
 return p_payment;
end $$;
revoke all on function public.guest_booking_options() from public,anon,authenticated;
revoke all on function public.guest_access_status(text) from public,anon,authenticated;
revoke all on function public.reserve_guest_booking(text,text,uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.finish_guest_booking(text,uuid,uuid,text,text,text,jsonb,bigint) from public,anon,authenticated;
grant execute on function public.guest_booking_options() to service_role;
grant execute on function public.guest_access_status(text) to service_role;
grant execute on function public.reserve_guest_booking(text,text,uuid,text,jsonb) to service_role;
grant execute on function public.finish_guest_booking(text,uuid,uuid,text,text,text,jsonb,bigint) to service_role;
