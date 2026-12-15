begin;
create table amora_private.event_scans (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events(id),
  ticket_id uuid references public.event_tickets(id),
  staff_id uuid not null,
  scanned_at timestamptz not null default clock_timestamp(),
  result text not null
);
alter table amora_private.event_scans enable row level security;
revoke all on amora_private.event_scans from public,anon,authenticated;
create index scans_by_event on amora_private.event_scans(event_id,id desc);
create unique index admission_once on amora_private.event_scans(ticket_id) where result='admitted';
create index if not exists tickets_by_event on public.event_tickets(event_id);

-- Preserve the previous row lock and entitlement checks, including legacy check_in callers.
alter function public.staff_scan(uuid,uuid,boolean) rename to check_ticket_locked;
revoke all on function public.check_ticket_locked(uuid,uuid,boolean) from public,anon,authenticated;

create function public.staff_scan(p_token uuid,p_event uuid,p_admit boolean default false)
returns table(result text,attendee text,event_name text)
language plpgsql security definer set search_path='' as $$
declare ticket uuid;
begin
  select s.result,s.attendee,s.event_name into strict result,attendee,event_name
    from public.check_ticket_locked(p_token,p_event,p_admit) s;
  select t.id into ticket from public.event_tickets t where t.token=p_token and t.event_id=p_event;
  insert into amora_private.event_scans(event_id,ticket_id,staff_id,result)
    values(p_event,ticket,auth.uid(),result);
  return next;
end $$;
create or replace function public.check_in(p_token uuid,p_event uuid) returns text
language sql security definer set search_path='' as $$select result from public.staff_scan(p_token,p_event,true)$$;
revoke all on function public.staff_scan(uuid,uuid,boolean) from public,anon;
grant execute on function public.staff_scan(uuid,uuid,boolean) to authenticated;

create function public.event_attendance(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if (public.has_role('owner') or public.has_role('admin') or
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
        select s.id,s.scanned_at,s.result,s.ticket_id,pe.full_name as attendee,
          staff.full_name as staff,et.checked_in_at as admitted_at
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
