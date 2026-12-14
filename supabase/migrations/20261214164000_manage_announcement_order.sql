begin;
alter table public.announcements
  add column display_order bigint,
  add column archived_at timestamptz,
  add constraint announcements_archive_unpublished check (archived_at is null or published is false);
create index announcements_published_display_order_idx on public.announcements(display_order desc nulls last, created_at desc, id asc)
where published and archived_at is null;

create function public.move_announcement(p_id uuid,p_direction text) returns boolean
language plpgsql security definer set search_path='' as $$
declare order_ids uuid[]; current_position integer; target_position integer; position_count integer; neighbor_id uuid;
begin
  if public.my_person() is null or public.community_admin() is distinct from true then
    raise exception 'Administrator access required.' using errcode='42501';
  end if;
  if p_direction is null or p_direction not in ('up','down') then
    raise exception 'Direction must be up or down.' using errcode='22023';
  end if;
  lock table public.announcements in share row exclusive mode;
  select array_agg(a.id order by a.display_order desc nulls last,a.created_at desc,a.id asc)
    into order_ids from public.announcements a where a.published and a.archived_at is null;
  current_position:=array_position(order_ids,p_id);
  if current_position is null then
    raise exception 'Only a published announcement can be moved.' using errcode='22023';
  end if;
  position_count:=cardinality(order_ids);
  target_position:=current_position+case when p_direction='up' then -1 else 1 end;
  if target_position<1 or target_position>position_count then return false; end if;
  neighbor_id:=order_ids[target_position];
  order_ids[target_position]:=p_id;
  order_ids[current_position]:=neighbor_id;
  update public.announcements a set display_order=position_count+1-ranked.pos
  from unnest(order_ids) with ordinality as ranked(announcement_id,pos)
  where a.id=ranked.announcement_id and a.display_order is distinct from position_count+1-ranked.pos;
  insert into public.audit_logs(actor,action,target,details) values(auth.uid(),'announcement_reordered',p_id,
    jsonb_build_object('from_position',current_position,'to_position',target_position,'neighbor_id',neighbor_id));
  return true;
end $$;

create function public.set_announcement_archived(p_id uuid,p_archived boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare old_row public.announcements%rowtype;
begin
  if public.my_person() is null or public.community_admin() is distinct from true then
    raise exception 'Administrator access required.' using errcode='42501';
  end if;
  if p_archived is null then raise exception 'Choose archive or restore.' using errcode='22023'; end if;
  lock table public.announcements in share row exclusive mode;
  select * into old_row from public.announcements where id=p_id for update;
  if not found then raise exception 'Announcement not found.' using errcode='22023'; end if;
  if (old_row.archived_at is not null)=p_archived then return false; end if;
  update public.announcements
    set archived_at=case when p_archived then clock_timestamp() else null end,published=false,display_order=null
    where id=p_id;
  insert into public.audit_logs(actor,action,target,details) values(auth.uid(),
    case when p_archived then 'announcement_archived' else 'announcement_restored' end,p_id,
    jsonb_build_object('was_published',old_row.published,'previous_display_order',old_row.display_order,'previous_archived_at',old_row.archived_at));
  return true;
end $$;
revoke all on function public.move_announcement(uuid,text),public.set_announcement_archived(uuid,boolean) from public,anon,authenticated;
grant execute on function public.move_announcement(uuid,text),public.set_announcement_archived(uuid,boolean) to authenticated;
commit;
