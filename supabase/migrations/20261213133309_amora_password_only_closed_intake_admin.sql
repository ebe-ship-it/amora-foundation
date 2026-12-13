begin;
-- During the closed-intake setup phase, permit password-only administration.
-- Once intake is opened, privileged operations again require AAL2.
create or replace function public.has_role(wanted text)
returns boolean language sql stable security definer set search_path='' as $$
  select amora_private.valid_session()
    and (
      coalesce(auth.jwt()->>'aal'='aal2',false)
      or (
        coalesce(auth.jwt()->>'aal'='aal1',false)
        and wanted in ('owner','admin')
        and public.intake_is_open() is false
      )
    )
    and exists(
      select 1 from public.user_roles r join public.people p on p.auth_id=r.user_id
      where r.user_id=auth.uid() and r.role=wanted
        and p.status='active' and p.login_id is not null and not p.must_change_password
    )
$$;
commit;