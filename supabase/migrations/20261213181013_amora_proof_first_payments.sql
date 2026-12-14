begin;
create table public.payment_proofs(
 id uuid primary key default gen_random_uuid(),
 person_id uuid not null references public.people(id),
 purpose text not null, event_id uuid references public.events(id), campaign_id uuid references public.campaigns(id),
 fingerprint text not null unique check(fingerprint ~ '^[a-f0-9]{64}$'),
 status text not null default 'uploading' check(status in ('uploading','submitted','clarification','verified','rejected')),
 created_at timestamptz not null default now(), reviewed_at timestamptz, reviewed_by uuid references auth.users(id), review_reason text,
 check(event_id is null or campaign_id is null)
);
alter table public.payment_proofs enable row level security;
revoke all on public.payment_proofs from public,anon,authenticated;
grant select(id,person_id,purpose,event_id,campaign_id,status,created_at,reviewed_at,review_reason) on public.payment_proofs to authenticated;
create policy proof_read on public.payment_proofs for select to authenticated using(person_id=public.my_person() or public.has_role('treasurer'));
create policy proof_evidence_read on storage.objects for select to authenticated using(bucket_id='payment-evidence' and exists(select 1 from public.payment_proofs p where p.id::text||'/evidence'=objects.name and p.status<>'uploading' and (p.person_id=public.my_person() or public.has_role('treasurer'))));
create function public.reserve_payment_proof(p_person uuid,p_hash text,p_event uuid,p_campaign uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare old public.payment_proofs%rowtype; label text:='General giving'; result uuid;
begin
 if not public.member_payments_open() or not exists(select 1 from public.people where id=p_person and kind='member' and status='active' and not must_change_password) then raise exception 'Member payments are closed';end if;
 if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or (p_event is not null and p_campaign is not null) then raise exception 'Invalid payment proof';end if;
 if p_event is not null then select name into label from public.events where id=p_event and status='published' and price_tzs>0; elsif p_campaign is not null then select name into label from public.campaigns where id=p_campaign and published; end if;
 if label is null then raise exception 'Payment purpose unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_person::text,17));
 select * into old from public.payment_proofs where fingerprint=p_hash;
 if found then
 if old.person_id=p_person and old.event_id is not distinct from p_event and old.campaign_id is not distinct from p_campaign then return jsonb_build_object('id',old.id,'status',old.status);end if;
 raise exception 'This proof has already been submitted';
 end if;
 if (select count(*) from public.payment_proofs where person_id=p_person and created_at>now()-interval '1 hour')>=10 then raise exception 'Submission limit reached; try later';end if;
 insert into public.payment_proofs(person_id,fingerprint,purpose,event_id,campaign_id) values(p_person,p_hash,label,p_event,p_campaign) returning id into result;
 return jsonb_build_object('id',result,'status','uploading');
end $$;
create function public.finish_payment_proof(p_person uuid,p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from storage.objects where bucket_id='payment-evidence' and name=p_id::text||'/evidence') then raise exception 'Upload incomplete';end if;
 update public.payment_proofs set status='submitted' where id=p_id and person_id=p_person and status='uploading';
 if found then insert into public.notifications(person_id,title,message) values(p_person,'Payment proof received','Your proof is awaiting treasurer review.');
 elsif not exists(select 1 from public.payment_proofs where id=p_id and person_id=p_person and status<>'uploading') then raise exception 'Proof unavailable';end if;
end $$;
create function public.review_payment_proof(p_id uuid,p_amount bigint,p_reference text,p_paid_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.payment_proofs%rowtype; result uuid;
begin
 if not public.has_role('treasurer') or coalesce(auth.jwt()->>'aal','')<>'aal2' then raise exception 'Verify your authenticator before approving payments';end if;
 select * into r from public.payment_proofs where id=p_id for update;
 if not found or r.status not in ('submitted','clarification') then raise exception 'Proof is not awaiting review';end if;
 if r.person_id=public.my_person() then raise exception 'Another treasurer must review your payment';end if;
 if p_amount is null or p_amount not between 1 and 1000000000 or p_reference is null or length(btrim(p_reference)) not between 1 and 100 or p_paid_at is null or p_paid_at>now()+interval '1 day' then raise exception 'Enter the confirmed transfer details';end if;
 insert into public.payments(id,person_id,amount_tzs,reference,paid_at,purpose,event_id,campaign_id) values(r.id,r.person_id,p_amount,upper(btrim(p_reference)),p_paid_at,r.purpose,r.event_id,r.campaign_id);
 result:=public.verify_payment(r.id);
 update public.payment_proofs set status='verified',reviewed_by=auth.uid(),reviewed_at=now(),review_reason=null where id=r.id;
 return result;
end $$;
create function public.respond_payment_proof(p_id uuid,p_status text,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 if not public.has_role('treasurer') or coalesce(auth.jwt()->>'aal','')<>'aal2' or p_status not in ('clarification','rejected') or p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Treasurer verification and reason required';end if;
 update public.payment_proofs set status=p_status,review_reason=btrim(p_reason),reviewed_by=auth.uid(),reviewed_at=now() where id=p_id and status in ('submitted','clarification') and person_id is distinct from public.my_person() returning person_id into pid;
 if not found then raise exception 'Proof not available for review';end if;
 insert into public.notifications(person_id,title,message) values(pid,case when p_status='rejected' then 'Payment proof rejected' else 'Payment clarification needed' end,btrim(p_reason));
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'proof_'||p_status,p_id);
end $$;
revoke all on function public.reserve_payment_proof(uuid,text,uuid,uuid),public.finish_payment_proof(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_payment_proof(uuid,text,uuid,uuid),public.finish_payment_proof(uuid,uuid) to service_role;
revoke all on function public.review_payment_proof(uuid,bigint,text,timestamptz),public.respond_payment_proof(uuid,text,text) from public,anon;
grant execute on function public.review_payment_proof(uuid,bigint,text,timestamptz),public.respond_payment_proof(uuid,text,text) to authenticated;
commit;