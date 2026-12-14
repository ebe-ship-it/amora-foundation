begin;

-- Support is a member-account action, independent of payment and guest intake.
drop policy add_support on public.support_requests;
create policy add_support on public.support_requests for insert to authenticated
  with check (
    person_id=public.my_person() and exists (
      select 1 from public.people p where p.id=person_id and p.kind='member'
        and p.status='active' and not p.must_change_password
    )
  );

create table amora_private.guest_uploads (
 id uuid primary key default gen_random_uuid(),
 reference_hash text not null unique check (reference_hash ~ '^[a-f0-9]{64}$'),
 payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
 touched_at timestamptz not null default now(),
 retired_at timestamptz
);
alter table amora_private.guest_uploads enable row level security;
revoke all on amora_private.guest_uploads from public,anon,authenticated;
create index guest_uploads_reconciliation on amora_private.guest_uploads(touched_at);

create function public.reserve_guest_evidence(p_hash text,p_payload text) returns uuid
language plpgsql security definer set search_path='' as $$
declare reserved_id uuid;
begin
 if public.intake_is_open() is distinct from true then raise exception 'Guest intake is closed'; end if;
 insert into amora_private.guest_uploads as attempt(reference_hash,payload_hash) values(p_hash,p_payload)
 on conflict(reference_hash) do update set touched_at=now()
 where attempt.payload_hash=excluded.payload_hash and attempt.retired_at is null
 returning id into reserved_id;
 if reserved_id is null then raise exception 'Guest upload reference is no longer available';end if;
 return reserved_id;
end $$;

create function public.finish_guest_evidence(p_name text,p_amount bigint,p_reference text,p_paid_at timestamptz,p_event uuid,p_payment uuid,p_hash text,p_payload text)
returns uuid language plpgsql security definer set search_path='' as $$
begin
 perform 1 from amora_private.guest_uploads u where u.id=p_payment and u.reference_hash=p_hash and u.payload_hash=p_payload and u.retired_at is null for update;
 if not found then raise exception 'Guest upload is no longer available'; end if;
 if exists(select 1 from public.payments where id=p_payment) then return p_payment; end if;
 return public.guest_submit_payment(p_name,p_amount,p_reference,p_paid_at,p_event,p_payment,p_hash);
end $$;

create function public.list_stale_guest_evidence() returns table(id uuid,object_path text)
language sql stable security definer set search_path='' as $$
 select u.id,o.name from amora_private.guest_uploads u
 join storage.objects o on o.bucket_id='payment-evidence' and o.name=u.id::text||'/evidence'
 where u.touched_at<now()-interval '24 hours'
 and not exists(select 1 from public.payments p where p.id=u.id)
 and not exists(select 1 from public.payment_proofs p where p.id=u.id)
 order by u.touched_at limit 100
$$;

create function public.claim_stale_guest_evidence(p_id uuid) returns text
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from amora_private.guest_uploads u where u.id=p_id and u.touched_at<now()-interval '24 hours' for update;
 if not found or exists(select 1 from public.payments where id=p_id)
  or exists(select 1 from public.payment_proofs where id=p_id) then return null; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='payment-evidence' and o.name=p_id::text||'/evidence') then return null; end if;
 update amora_private.guest_uploads set retired_at=coalesce(retired_at,now()) where id=p_id;
 return p_id::text||'/evidence';
end $$;
revoke execute on function public.reserve_guest_evidence(text,text),public.finish_guest_evidence(text,bigint,text,timestamptz,uuid,uuid,text,text),
 public.list_stale_guest_evidence(),public.claim_stale_guest_evidence(uuid) from public,anon,authenticated;
grant execute on function public.reserve_guest_evidence(text,text),public.finish_guest_evidence(text,bigint,text,timestamptz,uuid,uuid,text,text),
 public.list_stale_guest_evidence(),public.claim_stale_guest_evidence(uuid) to service_role;
commit;
