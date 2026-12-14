begin;

-- Share the approved amount only, never the note, approver or ledger details.
create function public.notify_members_of_approved_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (person_id, title, message)
  select id, 'Foundation expense approved',
    'AMORA recorded an approved expense of TZS ' || new.amount_tzs::text || '.'
  from public.people
  where kind = 'member' and status = 'active' and auth_id is not null;
  return new;
end
$$;

revoke all on function public.notify_members_of_approved_expense() from public, anon, authenticated;
create trigger notify_members_of_approved_expense
after update of status on public.expenses
for each row
when (old.status = 'pending' and new.status = 'approved')
execute function public.notify_members_of_approved_expense();

commit;
