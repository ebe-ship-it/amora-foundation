begin;
alter table public.payment_proofs add column member_reply text;
grant select(member_reply) on public.payment_proofs to authenticated;
create function public.reply_payment_proof(p_id uuid,p_message text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.my_person() is null or p_message is null or length(btrim(p_message)) not between 1 and 1000 then raise exception 'Enter a short reply';end if;
 update public.payment_proofs set member_reply=btrim(p_message),status='submitted' where id=p_id and person_id=public.my_person() and status='clarification';
 if not found then raise exception 'No clarification request is available';end if;
 insert into public.audit_logs(actor,action,target) values(auth.uid(),'proof_clarification_replied',p_id);
end $$;
revoke all on function public.reply_payment_proof(uuid,text) from public,anon;
grant execute on function public.reply_payment_proof(uuid,text) to authenticated;
commit;