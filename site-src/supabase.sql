-- CODE TO MOTION · AI Templates — run once in Supabase (project «Code to motion») → SQL Editor → Run.
-- Safe to run again: everything uses "if not exists" / "or replace".

-- ───────── 1) Download counter (starts at zero) ─────────
create table if not exists public.ctm_downloads (
  id bigint generated always as identity primary key,
  component_key text not null check (char_length(component_key) between 3 and 200),
  created_at timestamptz not null default now()
);
create index if not exists ctm_downloads_key_idx on public.ctm_downloads (component_key);
alter table public.ctm_downloads enable row level security;
-- No direct table access for visitors: only the two functions below.
revoke all on public.ctm_downloads from anon, authenticated;

create or replace function public.ctm_track_download(p_keys text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_keys is null or coalesce(array_length(p_keys, 1), 0) = 0 or array_length(p_keys, 1) > 50 then
    return;
  end if;
  insert into public.ctm_downloads (component_key)
  select distinct k from unnest(p_keys) as k
  where k ~ '^[a-z]+/[A-Za-z0-9._/@-]+$' and char_length(k) <= 200;
end $$;

create or replace function public.ctm_download_counts()
returns table (component_key text, total bigint, week bigint)
language sql stable security definer set search_path = public as $$
  select component_key,
         count(*) as total,
         count(*) filter (where created_at > now() - interval '7 days') as week
  from public.ctm_downloads
  group by component_key;
$$;

revoke all on function public.ctm_track_download(text[]) from public;
revoke all on function public.ctm_download_counts() from public;
grant execute on function public.ctm_track_download(text[]) to anon, authenticated;
grant execute on function public.ctm_download_counts() to anon, authenticated;

-- ───────── 2) "My Components": collections per signed-in user ─────────
create table if not exists public.ctm_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  position int not null default 0,
  is_public boolean not null default false,
  share_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ctm_collections_user_idx on public.ctm_collections (user_id);

create table if not exists public.ctm_collection_items (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.ctm_collections (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  component_type text not null check (char_length(component_type) <= 30),
  component_path text not null check (char_length(component_path) <= 200),
  component_name text not null check (char_length(component_name) <= 200),
  component_category text check (char_length(component_category) <= 80),
  added_at timestamptz not null default now(),
  unique (collection_id, component_type, component_path)
);
create index if not exists ctm_items_collection_idx on public.ctm_collection_items (collection_id);

alter table public.ctm_collections enable row level security;
alter table public.ctm_collection_items enable row level security;

drop policy if exists ctm_col_own on public.ctm_collections;
create policy ctm_col_own on public.ctm_collections
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists ctm_col_public_read on public.ctm_collections;
create policy ctm_col_public_read on public.ctm_collections
  for select to anon, authenticated
  using (is_public);

drop policy if exists ctm_item_own on public.ctm_collection_items;
create policy ctm_item_own on public.ctm_collection_items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.ctm_collections c where c.id = collection_id and c.user_id = (select auth.uid()))
  );

drop policy if exists ctm_item_public_read on public.ctm_collection_items;
create policy ctm_item_public_read on public.ctm_collection_items
  for select to anon, authenticated
  using (exists (select 1 from public.ctm_collections c where c.id = collection_id and c.is_public));

grant select, insert, update, delete on public.ctm_collections, public.ctm_collection_items to authenticated;
grant select on public.ctm_collections, public.ctm_collection_items to anon;

-- ───────── 3) Page views (admin stats tab) ─────────
-- Applied as migration "ctm_page_views": table ctm_page_views, rpc ctm_track_view(p_path, p_visitor),
-- rpc ctm_view_stats() (admins only, via public.is_admin()).

-- ───────── 4) Skilo v2 (migration "skilo_guarded_counters_likes_suggestions") ─────────
-- ctm_client_key(): hashed client IP (never stored in plain form) used to limit counting:
--   downloads once per component per client per day (max 100/day), views once per path per 30 min (max 600/day).
-- ctm_public_stats(): visitors, views, downloads, likes for the home page.
-- ctm_likes + ctm_toggle_like / ctm_like_info / ctm_like_counts: one like per component per client.
-- ctm_suggestions + ctm_suggest(): "suggest a component" (5/day per client), readable by admins only.
