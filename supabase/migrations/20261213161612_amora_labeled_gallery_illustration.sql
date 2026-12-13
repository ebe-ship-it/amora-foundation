begin;
alter table public.portal_settings add column show_illustrative_gallery boolean not null default true;
create function public.illustration_visible() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select show_illustrative_gallery from public.portal_settings where singleton),false)
$$;
create function public.set_illustration_visible(p_show boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_show is null or not (public.has_role('admin') or public.has_role('owner')) then raise exception 'Administrator required';end if;
 update public.portal_settings set show_illustrative_gallery=p_show where singleton;
 insert into public.audit_logs(actor,action,target) values(auth.uid(),case when p_show then 'illustration_enabled' else 'illustration_removed' end,null);
end $$;
revoke all on function public.illustration_visible(),public.set_illustration_visible(boolean) from public,anon,authenticated;
grant execute on function public.illustration_visible() to anon,authenticated;
grant execute on function public.set_illustration_visible(boolean) to authenticated;
commit;