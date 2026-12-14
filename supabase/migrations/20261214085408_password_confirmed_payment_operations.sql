begin;

create or replace function public.has_role(wanted text)
returns boolean language sql stable security definer set search_path='' as $$
  select amora_private.valid_session()
    and exists (
      select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
      where r.user_id=auth.uid() and r.role=wanted
        and p.status='active' and p.login_id is not null and not p.must_change_password
    );
$$;

alter table public.portal_settings add column member_payment_instructions text
  check (length(member_payment_instructions) <= 500);
alter table public.audit_logs add column details jsonb;
alter table public.payment_proofs add column destination_snapshot jsonb;
alter table public.payments add column destination_snapshot jsonb;

create function amora_private.payment_destination() returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'provider','M-Pesa Lipa', 'number',member_payment_number,
    'recipient',member_payment_recipient, 'instructions',member_payment_instructions,
    'confirmed',member_payment_confirmed_at is not null
  )
  from public.portal_settings where singleton;
$$;

create or replace function public.member_payment_destination() returns jsonb
language sql stable security definer set search_path='' as $$
  select amora_private.payment_destination()
  where public.has_role('owner') or (
    public.member_payments_open() and exists (
      select 1 from public.people where id=public.my_person()
        and kind='member' and status='active' and not must_change_password
    )
  );
$$;

create function public.guest_payment_destination() returns jsonb
language sql stable security definer set search_path='' as $$
  select amora_private.payment_destination() where public.intake_is_open();
$$;
revoke all on function public.guest_payment_destination() from public;
grant execute on function public.guest_payment_destination() to anon,authenticated;

create function amora_private.snapshot_payment_destination() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='payments' then
    select p.destination_snapshot into new.destination_snapshot
      from public.payment_proofs p where p.id=new.id;
    if found then return new; end if;
  end if;
  new.destination_snapshot := case when amora_private.payment_destination()->>'confirmed'='true'
    then amora_private.payment_destination() end;
  return new;
end $$;
create trigger snapshot_proof_destination before insert on public.payment_proofs
  for each row execute function amora_private.snapshot_payment_destination();
create trigger snapshot_payment_destination before insert on public.payments
  for each row execute function amora_private.snapshot_payment_destination();

-- Invoked only by the issued-accounts service after it rechecks the owner's password.
create function public.owner_payment_settings(
  p_actor uuid, p_operation text, p_open boolean default null, p_number text default null,
  p_recipient text default null, p_instructions text default null, p_reason text default null
) returns void language plpgsql security definer set search_path='' as $$
declare settings public.portal_settings%rowtype; previous jsonb; audit_details jsonb;
begin
  if not exists (
    select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
    where r.user_id=p_actor and r.role='owner' and p.status='active'
      and p.login_id is not null and not p.must_change_password
  ) then raise exception 'Active owner access required'; end if;

  select * into strict settings from public.portal_settings where singleton for update;
  case p_operation
    when 'destination' then
      if settings.member_payments_enabled or settings.intake_enabled then
        raise exception 'Close both intake switches before changing the destination';
      end if;
      if p_number is null or btrim(p_number) !~ '^[0-9]{5,15}$'
        or p_recipient is null or length(btrim(p_recipient)) not between 2 and 150
        or length(coalesce(p_instructions,''))>500 or p_reason is null
        or length(btrim(p_reason)) not between 3 and 300 then
        raise exception 'Check the number, recipient, instructions and reason';
      end if;
      previous := amora_private.payment_destination();
      update public.portal_settings set member_payment_number=btrim(p_number),
        member_payment_recipient=btrim(p_recipient), member_payment_instructions=nullif(btrim(p_instructions),''),
        member_payment_confirmed_at=now(), member_payment_confirmed_by=p_actor where singleton;
      audit_details := jsonb_build_object('previous',previous,'new',amora_private.payment_destination(),'reason',btrim(p_reason));
    when 'member', 'guest' then
      if p_open is null or (p_open and settings.member_payment_confirmed_at is null) then
        raise exception 'Confirm the destination before opening intake';
      end if;
      if p_operation='member' then
        update public.portal_settings set member_payments_enabled=p_open where singleton;
        previous := to_jsonb(settings.member_payments_enabled);
      else
        update public.portal_settings set intake_enabled=p_open where singleton;
        previous := to_jsonb(settings.intake_enabled);
      end if;
      audit_details := jsonb_build_object('previous',previous,'new',p_open);
    else raise exception 'Unknown payment settings action';
  end case;
  insert into public.audit_logs(actor,action,details) values(p_actor,'payment_settings_'||p_operation,audit_details);
end $$;
revoke all on function public.owner_payment_settings(uuid,text,boolean,text,text,text,text) from public,anon,authenticated;
grant execute on function public.owner_payment_settings(uuid,text,boolean,text,text,text,text) to service_role;
revoke all on function public.confirm_member_payment_destination(text,text), public.set_member_payments(boolean)
  from public,anon,authenticated;

create or replace function public.start_payment_proof_review(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.has_role('treasurer') is distinct from true then
    raise exception 'Treasurer access required';
  end if;
  update public.payment_proofs set review_started_at=coalesce(review_started_at,now())
    where id=p_id and status='submitted' and person_id is distinct from public.my_person();
  if not found then raise exception 'This proof is unavailable for review'; end if;
end $$;

create or replace function public.review_payment_proof(p_id uuid,p_amount bigint,p_reference text,p_paid_at timestamptz) returns uuid language plpgsql security definer set search_path='' as $$
declare r public.payment_proofs%rowtype; result uuid;
begin
 if not public.has_role('treasurer') then raise exception 'Treasurer access required';end if;
 select * into r from public.payment_proofs where id=p_id for update;
 if not found or r.status not in ('submitted','clarification') then raise exception 'Proof is not awaiting review';end if;
 if r.person_id=public.my_person() then raise exception 'Another treasurer must review your payment';end if;
 if p_amount is null or p_amount not between 1 and 1000000000 or p_reference is null or length(btrim(p_reference)) not between 1 and 100 or p_paid_at is null or p_paid_at>now()+interval '1 day' then raise exception 'Enter the confirmed transfer details';end if;
 insert into public.payments(id,person_id,amount_tzs,reference,paid_at,purpose,event_id,campaign_id) values(r.id,r.person_id,p_amount,upper(btrim(p_reference)),p_paid_at,r.purpose,r.event_id,r.campaign_id);
 result:=public.verify_payment(r.id);
 update public.payment_proofs set status='verified',reviewed_by=auth.uid(),reviewed_at=now(),review_reason=null where id=r.id;
 return result;
end $$;

create or replace function public.respond_payment_proof(p_id uuid,p_status text,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
 if not public.has_role('treasurer') or p_status not in ('clarification','rejected') or p_reason is null or length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Treasurer verification and reason required';end if;
 update public.payment_proofs set status=p_status,review_reason=btrim(p_reason),reviewed_by=auth.uid(),reviewed_at=now() where id=p_id and status in ('submitted','clarification') and person_id is distinct from public.my_person() returning person_id into pid;
 if not found then raise exception 'Proof not available for review';end if;
 insert into public.notifications(person_id,title,message) values(pid,case when p_status='rejected' then 'Payment proof rejected' else 'Payment clarification needed' end,btrim(p_reason));
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'proof_'||p_status,p_id);
end $$;

create or replace function public.verify_payment(p_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not public.has_role('treasurer') then raise exception 'Treasurer verification required';end if;
 if not exists(select 1 from storage.objects where bucket_id='payment-evidence' and name=p_id::text||'/evidence') then raise exception 'Payment evidence is missing';end if;
 if exists(select 1 from public.payments p join public.people pe on pe.id=p.person_id where p.id=p_id and pe.auth_id=auth.uid()) then raise exception 'Another treasurer must review your own payment';end if;
 return public.verify_payment_checked_internal(p_id);
end $$;

commit;
