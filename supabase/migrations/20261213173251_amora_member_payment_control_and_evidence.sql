begin;
alter table public.portal_settings add column if not exists member_payments_enabled boolean not null default false;
create function public.member_payments_open() returns boolean language sql stable security definer set search_path='' as $$select member_payments_enabled from public.portal_settings where singleton$$;
create function public.set_member_payments(p_open boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.has_role('owner') or coalesce(auth.jwt()->>'aal','')<>'aal2' or p_open is null then raise exception 'Owner authenticator verification required'; end if;
 update public.portal_settings set member_payments_enabled=p_open where singleton;
 insert into public.audit_logs(actor,action) values(auth.uid(),case when p_open then 'member_payments_opened' else 'member_payments_closed' end);
end $$;
revoke all on function public.member_payments_open() from public;
grant execute on function public.member_payments_open() to authenticated;
revoke all on function public.set_member_payments(boolean) from public,anon;
grant execute on function public.set_member_payments(boolean) to authenticated;
create or replace function public.submit_payment(p_amount bigint,p_reference text,p_date timestamptz,p_purpose text,p_event uuid default null,p_campaign uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not (public.intake_is_open() or (public.member_payments_open() and exists(select 1 from public.people where id=public.my_person() and kind='member'))) then raise exception 'Contribution intake is closed';end if;
 if p_date is null or p_purpose is null or length(btrim(p_purpose)) not between 1 and 180 or (p_event is not null and p_campaign is not null) then raise exception 'Enter a valid contribution purpose and date';end if;
 if exists(select 1 from public.payments where person_id=public.my_person() and created_at>now()-interval '1 minute' offset 4) then raise exception 'Try again in a minute';end if;
 return public.submit_payment_internal(p_amount,p_reference,p_date,btrim(p_purpose),p_event,p_campaign);
end $$;
drop policy payment_evidence_upload on storage.objects;
create policy payment_evidence_upload on storage.objects for insert to authenticated with check(bucket_id='payment-evidence' and exists(select 1 from public.payments p where p.id::text||'/evidence'=objects.name and p.person_id=public.my_person() and p.status='pending') and (public.intake_is_open() or (public.member_payments_open() and exists(select 1 from public.people where id=public.my_person() and kind='member'))));
-- Evidence and a different reviewer are mandatory for approval.
alter function public.verify_payment(uuid) rename to verify_payment_checked_internal;
revoke all on function public.verify_payment_checked_internal(uuid) from public,anon,authenticated;
create function public.verify_payment(p_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
begin
 if not public.has_role('treasurer') or (public.member_payments_open() and coalesce(auth.jwt()->>'aal','')<>'aal2') then raise exception 'Treasurer verification required';end if;
 if not exists(select 1 from storage.objects where bucket_id='payment-evidence' and name=p_id::text||'/evidence') then raise exception 'Payment evidence is missing';end if;
 if exists(select 1 from public.payments p join public.people pe on pe.id=p.person_id where p.id=p_id and pe.auth_id=auth.uid()) then raise exception 'Another treasurer must review your own payment';end if;
 return public.verify_payment_checked_internal(p_id);
end $$;
revoke all on function public.verify_payment(uuid) from public,anon;
grant execute on function public.verify_payment(uuid) to authenticated;
commit;