-- visiontheweb: accounts, drafts and private photo storage.
-- Run this once in the Supabase SQL editor (Dashboard → SQL Editor → New query → paste → Run).
-- It is safe to run again: every statement is idempotent.
--
-- Security model
--   * Sign-in is Google only (configured in the dashboard, not here).
--   * Row Level Security is on for every table: a user can read and change only their own rows.
--   * Photos live in a PRIVATE bucket, one folder per user (<user id>/<asset id>); a user can only
--     touch files inside their own folder. There are no public URLs.
--   * Size and count limits stop one account from filling the free tier.
--   * Users can delete their account and everything in it from the site.

-- ---------------------------------------------------------------- drafts
create table if not exists public.drafts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 60),
  doc         jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) <= 4000000),
  thumb       text check (thumb is null or (char_length(thumb) <= 120000 and thumb like 'data:image/jpeg;base64,%')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists drafts_user_updated on public.drafts (user_id, updated_at desc);

alter table public.drafts enable row level security;
alter table public.drafts force row level security;

drop policy if exists "own drafts: read"   on public.drafts;
drop policy if exists "own drafts: insert" on public.drafts;
drop policy if exists "own drafts: update" on public.drafts;
drop policy if exists "own drafts: delete" on public.drafts;

create policy "own drafts: read"   on public.drafts for select to authenticated using ((select auth.uid()) = user_id);
create policy "own drafts: insert" on public.drafts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own drafts: update" on public.drafts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own drafts: delete" on public.drafts for delete to authenticated using ((select auth.uid()) = user_id);

-- anonymous visitors get nothing at all
revoke all on public.drafts from anon;
grant select, insert, update, delete on public.drafts to authenticated;

-- server keeps the timestamps and the owner honest, whatever the client sends
create or replace function public.drafts_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
    if (select count(*) from public.drafts d where d.user_id = new.user_id) >= 50 then
      raise exception 'draft limit reached' using errcode = 'P0001';
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists drafts_guard on public.drafts;
create trigger drafts_guard before insert or update on public.drafts
  for each row execute function public.drafts_guard();

-- ---------------------------------------------------------------- photos (private storage)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- how many files a user already has (used by the upload policy below)
create or replace function public.my_photo_count()
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from storage.objects o
  where o.bucket_id = 'photos' and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;
revoke all on function public.my_photo_count() from public, anon;
grant execute on function public.my_photo_count() to authenticated;

drop policy if exists "own photos: read"   on storage.objects;
drop policy if exists "own photos: upload" on storage.objects;
drop policy if exists "own photos: update" on storage.objects;
drop policy if exists "own photos: delete" on storage.objects;

create policy "own photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own photos: upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{1,64}$'
    and public.my_photo_count() < 1500
  );

create policy "own photos: update" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own photos: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- delete my account
-- The site removes the user's photos through the Storage API first, then calls this.
-- Deleting the auth user cascades to every draft.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  delete from public.drafts where user_id = me;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
