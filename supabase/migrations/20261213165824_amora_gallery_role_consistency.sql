begin;
-- Use the central role check, including the current closed-intake setup policy.
-- Requiring AAL2 again here denied legitimate owners while other admin pages worked.
create or replace function public.can_manage_gallery()
returns boolean language sql stable set search_path='' as $$
 select public.has_role('admin') or public.has_role('owner')
$$;
commit;