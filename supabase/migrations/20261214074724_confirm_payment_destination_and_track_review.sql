begin;

alter table public.portal_settings
  add column member_payment_number text,
  add column member_payment_recipient text,
  add column member_payment_confirmed_at timestamptz,
  add column member_payment_confirmed_by uuid references auth.users(id),
  add constraint member_payment_destination_complete check (
    (member_payment_number is null and member_payment_recipient is null
      and member_payment_confirmed_at is null and member_payment_confirmed_by is null)
    or
    (member_payment_number is not null and member_payment_number ~ '^[0-9]{5,15}$'
      and member_payment_recipient is not null and length(member_payment_recipient) between 2 and 150
      and member_payment_confirmed_at is not null and member_payment_confirmed_by is not null)
  );

create or replace function public.member_payments_open() returns boolean
language sql stable security definer set search_path='' as $$
  select member_payments_enabled and member_payment_confirmed_at is not null
  from public.portal_settings where singleton;
$$;

create function public.confirm_member_payment_destination(p_number text, p_recipient text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.has_role('owner') is distinct from true or coalesce(auth.jwt()->>'aal','')<>'aal2' then
    raise exception 'Owner authenticator verification required';
  end if;
  p_number := btrim(p_number);
  p_recipient := btrim(p_recipient);
  if p_number is null or p_number !~ '^[0-9]{5,15}$' or p_recipient is null or length(p_recipient) not between 2 and 150 then
    raise exception 'Enter a valid Lipa number and recipient name';
  end if;
  update public.portal_settings
    set member_payment_number=p_number, member_payment_recipient=p_recipient,
        member_payment_confirmed_at=now(), member_payment_confirmed_by=auth.uid()
    where singleton and not (member_payments_enabled and member_payment_confirmed_at is not null);
  if not found then raise exception 'Close member payments before changing the destination'; end if;
  insert into public.audit_logs(actor,action) values(auth.uid(),'member_payment_destination_confirmed');
end $$;

create or replace function public.set_member_payments(p_open boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.has_role('owner') is distinct from true or coalesce(auth.jwt()->>'aal','')<>'aal2' or p_open is null then
    raise exception 'Owner authenticator verification required';
  end if;
  update public.portal_settings set member_payments_enabled=p_open
    where singleton and (not p_open or member_payment_confirmed_at is not null);
  if not found then raise exception 'Confirm the payment destination before opening member payments'; end if;
  insert into public.audit_logs(actor,action)
    values(auth.uid(),case when p_open then 'member_payments_opened' else 'member_payments_closed' end);
end $$;

create function public.member_payment_destination() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('number', member_payment_number, 'recipient', member_payment_recipient,
    'confirmed', member_payment_confirmed_at is not null)
  from public.portal_settings
  where singleton and (
    public.has_role('owner') or (
      public.member_payments_open() and exists(
        select 1 from public.people where id=public.my_person() and kind='member' and status='active' and not must_change_password
      )
    )
  );
$$;

revoke all on function public.confirm_member_payment_destination(text,text), public.member_payment_destination() from public,anon;
grant execute on function public.confirm_member_payment_destination(text,text), public.member_payment_destination() to authenticated;

alter table public.payment_proofs
  add column review_started_at timestamptz,
  add column suggested_amount_tzs bigint check (suggested_amount_tzs between 1 and 1000000000),
  add column suggested_reference text check (length(suggested_reference) between 1 and 100),
  add column suggested_date date;
grant select(review_started_at,suggested_amount_tzs,suggested_reference,suggested_date) on public.payment_proofs to authenticated;

create function public.start_payment_proof_review(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.has_role('treasurer') is distinct from true or coalesce(auth.jwt()->>'aal','')<>'aal2' then
    raise exception 'Verify your authenticator before reviewing payments';
  end if;
  update public.payment_proofs set review_started_at=coalesce(review_started_at,now())
    where id=p_id and status='submitted' and person_id is distinct from public.my_person();
  if not found then raise exception 'This proof is unavailable for review'; end if;
end $$;
revoke all on function public.start_payment_proof_review(uuid) from public,anon;
grant execute on function public.start_payment_proof_review(uuid) to authenticated;

create function public.finish_payment_proof_with_hints(
  p_person uuid, p_id uuid, p_amount bigint, p_reference text, p_date date
) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.payment_proofs
  set suggested_amount_tzs=p_amount, suggested_reference=upper(nullif(btrim(p_reference),'') ), suggested_date=p_date
  where id=p_id and person_id=p_person and status='uploading';
  perform public.finish_payment_proof(p_person,p_id);
end $$;
revoke all on function public.finish_payment_proof_with_hints(uuid,uuid,bigint,text,date) from public,anon,authenticated;
grant execute on function public.finish_payment_proof_with_hints(uuid,uuid,bigint,text,date) to service_role;

-- An issued member's event ideas do not require opening guest or financial intake.
drop policy suggestion_create on public.event_suggestions;
create policy suggestion_create on public.event_suggestions for insert to authenticated with check(
  person_id=public.my_person() and exists (
    select 1 from public.people where id=public.my_person() and kind='member' and status='active' and not must_change_password
  )
);
commit;
