begin;
-- Gate staff retain aggregate counts and an immediate verified ticket response.
-- Only owners and administrators need identifying details from past scans.
create or replace function public.event_attendance(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare may_view_private_history boolean := coalesce(public.has_role('owner') or public.has_role('admin'), false);
begin
  if (may_view_private_history or
     (public.has_role('staff') and exists (
       select 1 from public.event_staff_assignments where event_id=p_event and user_id=auth.uid()
     ))) is distinct from true then raise exception 'Event access required'; end if;
  return (
    select jsonb_build_object(
      'issued',count(*),
      'admitted',count(*) filter(where t.checked_in_at is not null),
      'valid',count(*) filter(where t.checked_in_at is null and t.revoked_at is null
        and e.status='published' and p.status='active' and (t.payment_id is null or pay.status='verified')),
      'revoked',count(*) filter(where t.revoked_at is not null),
      'duplicates',(select count(*) from amora_private.event_scans where event_id=p_event and result='already_used'),
      'invalid',(select count(*) from amora_private.event_scans where event_id=p_event
         and result not in ('eligible','admitted','already_used')),
      'recent',coalesce((select jsonb_agg(entry order by entry.id desc) from (
        select s.id,s.scanned_at,s.result,
          case when may_view_private_history then s.ticket_id end as ticket_id,
          case when may_view_private_history then pe.full_name end as attendee,
          case when may_view_private_history then staff.full_name end as staff,
          case when may_view_private_history then et.checked_in_at end as admitted_at
        from amora_private.event_scans s
        left join public.event_tickets et on et.id=s.ticket_id
        left join public.people pe on pe.id=et.person_id
        left join public.people staff on staff.auth_id=s.staff_id
        where s.event_id=p_event order by s.id desc limit 100
      ) entry),'[]'::jsonb)
    ) from public.event_tickets t join public.events e on e.id=t.event_id
    join public.people p on p.id=t.person_id left join public.payments pay on pay.id=t.payment_id
    where t.event_id=p_event
  );
end $$;
revoke all on function public.event_attendance(uuid) from public,anon;
grant execute on function public.event_attendance(uuid) to authenticated;
commit;
