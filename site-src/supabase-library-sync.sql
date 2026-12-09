-- Applied 2026-12-05 (migration feedback_counts_and_library_sync).
-- 1) public.ctm_feedback_counts(): {item_id: [works, fails]} for rated items, counts only (no comments, no user ids).
--    Invoker wrapper over private.ctm_feedback_counts() (SECURITY DEFINER), like the other public RPCs.
-- 2) public.ctm_user_library: one row per signed-in user (data jsonb, <= 200 KB). RLS: the owner alone can
--    select/insert/update/delete their row; anon has no grants. Used by My Library to sync across devices.
-- The full SQL is in the Supabase migration history.

-- 2026-12-09: feedback policies — auth.uid() evaluated once per query, one UPDATE policy, index for the user FK
create index if not exists ctm_item_feedback_user_idx on public.ctm_item_feedback(user_id);
-- policies recreated "to authenticated" with (select auth.uid()); "admins moderate feedback" merged into
-- "users edit own feedback or admins moderate" (same rights as before: owner edits unhidden rows, admins edit any)
