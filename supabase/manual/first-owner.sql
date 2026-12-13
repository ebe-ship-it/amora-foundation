-- FIRST OWNER ONLY. Run once in the Supabase SQL Editor AFTER creating the
-- confirmed Auth user with your own password in Authentication > Users > Add user.
-- Internal non-deliverable alias: amr-owner0001@accounts.amora.invalid
-- The actual sign-in ID on the AMORA site is AMR-OWNER0001.
-- Never put the owner's password in this file, GitHub, or ChatGPT.
-- Change these two values if choosing a different ID or authorized display name.
begin;
do $$
declare
  chosen_id text := 'AMR-OWNER0001';
  display_name text := 'AMORA Owner';
  uid uuid;
begin
  -- Prevent simultaneous first-owner setups.
  lock table public.user_roles in share row exclusive mode;
  if exists(select 1 from public.user_roles where role='owner') then
    raise exception 'An owner already exists; use authorized account management instead';
  end if;
  if chosen_id !~ '^AMR-[A-Z0-9]{4,20}$' then raise exception 'Invalid AMORA ID';end if;
  select id into uid from auth.users where email=lower(chosen_id)||'@accounts.amora.invalid' and email_confirmed_at is not null;
  if uid is null then raise exception 'Create and confirm the matching Auth account in the dashboard first';end if;
  if exists(select 1 from public.people where auth_id=uid or login_id=chosen_id) then raise exception 'Account already linked; review before proceeding';end if;
  insert into public.people(auth_id,login_id,full_name,kind,status)
  values(uid,chosen_id,display_name,'member','active');
  insert into public.user_roles(user_id,role) values(uid,'owner');
end $$;
commit;
-- Sign in at https://amora-foundation.amorafoundation-tz.workers.dev/admin
-- Complete authenticator enrollment before entering Administration.
