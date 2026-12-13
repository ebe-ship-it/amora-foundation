-- Non-destructive smoke checks. Run as database administrator in a test project.
-- These tests use database role/claim simulation, not genuine authenticated sessions.
begin;
set local role anon;
select public.intake_is_open() as intake_open,
       public.has_role('owner') as anon_owner,
       public.has_role('treasurer') as anon_treasurer,
       public.my_person() is null as anon_no_person,
       public.verify_document('receipt','00000000-0000-0000-0000-000000000000') as fake_receipt_valid,
       has_table_privilege('anon','public.payments','select') as anon_payment_read,
       has_function_privilege('anon','public.verify_payment(uuid)','execute') as anon_verify_payment;
rollback;
begin;
set local role authenticated;
select set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001","aal":"aal2","session_id":"00000000-0000-0000-0000-000000000002"}',true);
select public.portal_session_is_valid() as invalid_session_accepted,
       public.has_role('admin') as admin_access,
       public.has_role('treasurer') as treasurer_access,
       public.my_person() is null as no_person,
       (select count(*) from public.payments) as visible_payments,
       (select count(*) from public.people) as visible_people;
rollback;
