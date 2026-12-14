begin;
create table amora_private.guest_contact_threads (
 id uuid primary key default gen_random_uuid(), reference_hash bytea not null unique,
 guest_name text not null check(char_length(guest_name) between 1 and 120),
 status text not null check(status in ('awaiting_admin','awaiting_guest','closed')) default 'awaiting_admin',
 last_sender text not null check(last_sender in ('guest','admin')) default 'guest',
 last_body text not null check(char_length(last_body) between 1 and 2500),
 created_at timestamptz not null default clock_timestamp(), updated_at timestamptz not null default clock_timestamp()
);
create table amora_private.guest_contact_messages (
 id bigint generated always as identity primary key,
 thread_id uuid not null references amora_private.guest_contact_threads(id), request_id uuid not null,
 sender text not null check(sender in ('guest','admin')), actor_id uuid,
 body text not null check(char_length(body) between 1 and 2500), created_at timestamptz not null default clock_timestamp(),
 unique(thread_id,sender,request_id), check((sender='guest' and actor_id is null) or (sender='admin' and actor_id is not null))
);
alter table amora_private.guest_contact_threads enable row level security;
alter table amora_private.guest_contact_messages enable row level security;
revoke all on amora_private.guest_contact_threads,amora_private.guest_contact_messages from public,anon,authenticated;
create index guest_contact_rate on amora_private.guest_contact_threads(created_at);
create index guest_contact_queue on amora_private.guest_contact_threads(status,updated_at desc,id desc);
create index guest_contact_history on amora_private.guest_contact_messages(thread_id,id desc);
create function amora_private.guest_contact_is_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select public.portal_session_is_valid() is true and (public.has_role('owner') is true or public.has_role('admin') is true)
$$;
create function amora_private.guest_contact_details(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',t.guest_name,'status',t.status,'updated_at',t.updated_at,'messages',
 coalesce((select jsonb_agg(jsonb_build_object('sender',m.sender,'body',m.body,'created_at',m.created_at) order by m.id)
 from (select id,sender,body,created_at from amora_private.guest_contact_messages where thread_id=t.id order by id desc limit 200) m),'[]'::jsonb))
 from amora_private.guest_contact_threads t where t.id=p_id
$$;
revoke all on function amora_private.guest_contact_is_admin(),amora_private.guest_contact_details(uuid) from public,anon,authenticated;
create function public.guest_contact_start(p_reference uuid,p_name text,p_message text) returns uuid
language plpgsql security definer set search_path='' as $$
declare digest bytea; thread uuid; body text:=btrim(p_message); guest text:=btrim(p_name);
begin
 if p_reference is null or p_reference::text !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
 or body is null or char_length(body) not between 1 and 2500 or guest is null or char_length(guest) not between 1 and 120
 then raise exception 'Enter a name and a message.' using errcode='22023'; end if;
 digest:=sha256(convert_to(p_reference::text,'UTF8'));
 perform pg_advisory_xact_lock(631497284923045123::bigint);
 if exists(select 1 from amora_private.guest_contact_threads where reference_hash=digest) then return p_reference; end if;
 if (select count(*) from amora_private.guest_contact_threads where created_at>now()-interval '1 hour')>=120 then
 raise exception 'Guest messaging is busy. Try again later.' using errcode='P0001';end if;
 insert into amora_private.guest_contact_threads(reference_hash,guest_name,last_body) values(digest,guest,body) returning id into thread;
 insert into amora_private.guest_contact_messages(thread_id,request_id,sender,body) values(thread,gen_random_uuid(),'guest',body);
 return p_reference;
end $$;
create function public.guest_contact_get(p_reference uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select amora_private.guest_contact_details(id) from amora_private.guest_contact_threads
 where reference_hash=sha256(convert_to(p_reference::text,'UTF8'))
$$;
create function public.guest_contact_send(p_reference uuid,p_request_id uuid,p_message text) returns boolean
language plpgsql security definer set search_path='' as $$
declare t amora_private.guest_contact_threads%rowtype; body text:=btrim(p_message);
begin
 if p_request_id is null or body is null or char_length(body) not between 1 and 2500 then
 raise exception 'Enter a message of up to 2500 characters.' using errcode='22023';end if;
 select * into t from amora_private.guest_contact_threads where reference_hash=sha256(convert_to(p_reference::text,'UTF8')) for update;
 if not found then raise exception 'Conversation not found.' using errcode='P0001';end if;
 if exists(select 1 from amora_private.guest_contact_messages where thread_id=t.id and sender='guest' and request_id=p_request_id) then return true;end if;
 if t.status='closed' then raise exception 'This conversation is closed.' using errcode='P0001';end if;
 if (select count(*) from amora_private.guest_contact_messages where thread_id=t.id and sender='guest' and created_at>now()-interval '1 hour')>=12 then
 raise exception 'Too many messages. Wait before trying again.' using errcode='P0001';end if;
 insert into amora_private.guest_contact_messages(thread_id,request_id,sender,body) values(t.id,p_request_id,'guest',body);
 update amora_private.guest_contact_threads set status='awaiting_admin',last_sender='guest',last_body=body,updated_at=clock_timestamp() where id=t.id;
 return true;
end $$;
create function public.admin_guest_contact_list(p_before timestamptz default null,p_before_id uuid default null,p_status text default 'awaiting_admin') returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not amora_private.guest_contact_is_admin() then raise exception 'Administrator access required.' using errcode='42501';end if;
 if p_status is null or p_status not in ('all','awaiting_admin','awaiting_guest','closed') or ((p_before is null)<>(p_before_id is null)) then raise exception 'Invalid inbox filter.' using errcode='22023';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.guest_name,'status',t.status,'updated_at',t.updated_at,'last_sender',t.last_sender,'preview',left(t.last_body,140)) order by t.updated_at desc,t.id desc)
 from (select * from amora_private.guest_contact_threads where (p_status='all' or status=p_status)
 and (p_before is null or (updated_at,id)<(p_before,p_before_id)) order by updated_at desc,id desc limit 40) t),'[]'::jsonb);
end $$;
create function public.admin_guest_contact_pending_count() returns bigint
language plpgsql stable security definer set search_path='' as $$
begin
 if not amora_private.guest_contact_is_admin() then raise exception 'Administrator access required.' using errcode='42501';end if;
 return (select count(*) from amora_private.guest_contact_threads where status='awaiting_admin');
end $$;
create function public.admin_guest_contact_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not amora_private.guest_contact_is_admin() then raise exception 'Administrator access required.' using errcode='42501';end if;
 return amora_private.guest_contact_details(p_id);
end $$;
create function public.admin_guest_contact_reply(p_id uuid,p_request_id uuid,p_message text) returns boolean
language plpgsql security definer set search_path='' as $$
declare t amora_private.guest_contact_threads%rowtype; body text:=btrim(p_message);
begin
 if not amora_private.guest_contact_is_admin() then raise exception 'Administrator access required.' using errcode='42501';end if;
 if p_request_id is null or body is null or char_length(body) not between 1 and 2500 then raise exception 'Enter a message of up to 2500 characters.' using errcode='22023';end if;
 select * into t from amora_private.guest_contact_threads where id=p_id for update;
 if not found then raise exception 'Conversation not found.' using errcode='P0001';end if;
 if exists(select 1 from amora_private.guest_contact_messages where thread_id=t.id and sender='admin' and request_id=p_request_id) then return true;end if;
 if t.status='closed' then raise exception 'Reopen this conversation before replying.' using errcode='P0001';end if;
 insert into amora_private.guest_contact_messages(thread_id,request_id,sender,actor_id,body) values(t.id,p_request_id,'admin',auth.uid(),body);
 update amora_private.guest_contact_threads set status='awaiting_guest',last_sender='admin',last_body=body,updated_at=clock_timestamp() where id=t.id;
 return true;
end $$;
create function public.admin_guest_contact_set_status(p_id uuid,p_status text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not amora_private.guest_contact_is_admin() then raise exception 'Administrator access required.' using errcode='42501';end if;
 if p_status is null or p_status not in ('awaiting_admin','awaiting_guest','closed') then raise exception 'Invalid conversation status.' using errcode='22023';end if;
 update amora_private.guest_contact_threads set status=p_status,updated_at=clock_timestamp() where id=p_id;
 if not found then raise exception 'Conversation not found.' using errcode='P0001';end if;
 return true;
end $$;
revoke all on function public.guest_contact_start(uuid,text,text),public.guest_contact_get(uuid),public.guest_contact_send(uuid,uuid,text),public.admin_guest_contact_list(timestamptz,uuid,text),public.admin_guest_contact_pending_count(),public.admin_guest_contact_get(uuid),public.admin_guest_contact_reply(uuid,uuid,text),public.admin_guest_contact_set_status(uuid,text) from public,anon,authenticated;
grant execute on function public.guest_contact_start(uuid,text,text),public.guest_contact_get(uuid),public.guest_contact_send(uuid,uuid,text) to anon,authenticated;
grant execute on function public.admin_guest_contact_list(timestamptz,uuid,text),public.admin_guest_contact_pending_count(),public.admin_guest_contact_get(uuid),public.admin_guest_contact_reply(uuid,uuid,text),public.admin_guest_contact_set_status(uuid,text) to authenticated;
commit;
