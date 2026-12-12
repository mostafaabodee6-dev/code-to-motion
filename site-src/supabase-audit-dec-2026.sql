-- Skilo full audit (12 Dec 2026). NOT applied yet: apply at publish time.
-- Same access as before, fewer policies for Postgres to check on every read.
-- 1) private.rpc_hits gets a primary key.
-- 2) ctm_collections / ctm_collection_items: one SELECT policy each instead of two
--    (own rows OR public), and the owner's write rights split into INSERT/UPDATE/DELETE.
begin;

alter table private.rpc_hits add column if not exists id bigint generated always as identity primary key;

-- collections
drop policy if exists ctm_col_own on public.ctm_collections;
drop policy if exists ctm_col_public_read on public.ctm_collections;
create policy ctm_col_read on public.ctm_collections for select to anon, authenticated
  using (is_public or user_id = (select auth.uid()));
create policy ctm_col_insert on public.ctm_collections for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy ctm_col_update on public.ctm_collections for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ctm_col_delete on public.ctm_collections for delete to authenticated
  using (user_id = (select auth.uid()));

-- collection items
drop policy if exists ctm_item_own on public.ctm_collection_items;
drop policy if exists ctm_item_public_read on public.ctm_collection_items;
create policy ctm_item_read on public.ctm_collection_items for select to anon, authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.ctm_collections c where c.id = ctm_collection_items.collection_id and c.is_public));
create policy ctm_item_insert on public.ctm_collection_items for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.ctm_collections c where c.id = ctm_collection_items.collection_id and c.user_id = (select auth.uid())));
create policy ctm_item_update on public.ctm_collection_items for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.ctm_collections c where c.id = ctm_collection_items.collection_id and c.user_id = (select auth.uid())));
create policy ctm_item_delete on public.ctm_collection_items for delete to authenticated
  using (user_id = (select auth.uid()));

commit;
-- Not done in SQL:
-- * Leaked-password protection: an Auth setting in the Supabase dashboard (Authentication > Sign In / Providers > Password).
-- * The 5 "unused" indexes are on user_id / foreign-key columns; they are idle only because traffic is low, so they stay.
