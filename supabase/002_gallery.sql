-- Prepared for a local Supabase test project. The demo uses IndexedDB.
begin;

create function public.can_manage_gallery() returns boolean
language sql stable set search_path = '' as $$
  select (select auth.jwt() ->> 'aal') = 'aal2'
    and (public.has_role('admin') or public.has_role('owner'));
$$;
revoke all on function public.can_manage_gallery() from public;
grant execute on function public.can_manage_gallery() to anon, authenticated;

create table public.gallery_albums (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  title text not null check (length(btrim(title)) between 1 and 100),
  description text not null default '' check (length(description) <= 1500),
  category text not null check (category in ('event', 'charity', 'memory')),
  photo_date date not null,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.gallery_albums(id) on delete cascade,
  caption text not null default '' check (length(caption) <= 240),
  position smallint not null default 0 check (position >= 0),
  approved boolean not null default false check (not approved or length(btrim(caption)) > 0),
  featured boolean not null default false,
  is_cover boolean not null default false,
  allow_download boolean not null default false,
  preview_path text generated always as (album_id::text || '/' || id::text || '/preview.webp') stored,
  original_path text generated always as (album_id::text || '/' || id::text || '/original') stored
);
create unique index gallery_one_cover_per_album on public.gallery_photos(album_id) where is_cover;
create index gallery_photos_display on public.gallery_photos(album_id, position, id);

alter table public.gallery_albums enable row level security;
alter table public.gallery_photos enable row level security;
revoke all on public.gallery_albums, public.gallery_photos from anon, authenticated;
grant select on public.gallery_albums, public.gallery_photos to anon, authenticated;
grant insert, update, delete on public.gallery_albums, public.gallery_photos to authenticated;

create policy gallery_albums_read on public.gallery_albums for select to anon, authenticated
  using (published or (select public.can_manage_gallery()));
create policy gallery_albums_manage on public.gallery_albums for all to authenticated
  using ((select public.can_manage_gallery())) with check ((select public.can_manage_gallery()));
create policy gallery_photos_read on public.gallery_photos for select to anon, authenticated
  using ((select public.can_manage_gallery()) or (approved and exists (
    select 1 from public.gallery_albums a where a.id = album_id and a.published
  )));
create policy gallery_photos_manage on public.gallery_photos for all to authenticated
  using ((select public.can_manage_gallery())) with check ((select public.can_manage_gallery()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('amora-gallery', 'amora-gallery', false, 4194304, array['image/jpeg','image/png','image/webp']);

-- Grant object visibility only when its approved metadata is visible. Originals
-- have a separate permission. Signed URLs should be short-lived.
create policy gallery_objects_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'amora-gallery' and (
    (select public.can_manage_gallery()) or exists (
      select 1 from public.gallery_photos p
      join public.gallery_albums a on a.id = p.album_id
      where a.published and p.approved and
        (name = p.preview_path or (p.allow_download and name = p.original_path))
    )
  ));

-- Insert metadata in a draft before uploading. Keep deletes available to
-- privileged users even if a metadata row has already been removed.
create policy gallery_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'amora-gallery' and (select public.can_manage_gallery())
    and exists (select 1 from public.gallery_photos p where name in (p.preview_path, p.original_path)));
create policy gallery_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'amora-gallery' and (select public.can_manage_gallery()))
  with check (bucket_id = 'amora-gallery' and (select public.can_manage_gallery())
    and exists (select 1 from public.gallery_photos p where name in (p.preview_path, p.original_path)));
create policy gallery_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'amora-gallery' and (select public.can_manage_gallery()));

commit;
