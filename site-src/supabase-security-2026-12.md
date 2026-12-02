# Supabase security hardening — 2026-12-02

Applied to project jymqwpfiecacwzpkjmjc as two migrations: `security_hardening_rpc_limits` and
`move_security_definer_rpcs_to_private` (see `supabase_migrations.schema_migrations`).

1. New schema `private` (not exposed by the API). The 21 SECURITY DEFINER functions the site calls moved there;
   `public` keeps SECURITY INVOKER wrappers with the same names, arguments and results, so no client change is
   needed. RLS policies that used `public.is_admin()` now point at `private.is_admin()` (same function).
2. Brute force: wrong workshop codes are recorded per client (hashed IP); 20 wrong codes in 15 minutes
   (10 for the moderator code) → `too_many_attempts`. Wrong codes no longer raise inside write functions
   (they return null/false) so the failure record is kept.
3. Rate limits per client: workshop_ask 30/hour, workshop_vote 600/day, toggle_vote 300/day (existing: suggestions 5/day,
   likes 200/day, downloads 100/day, views 600/day, item feedback 30/day).
4. Input limits: workshop name 1–80, question 1–2,000 characters; suggestion title 1–200, URL ≤500 (http/https only),
   note ≤2,000, email ≤254.
5. `ctm_view_stats` (admin numbers) is no longer callable without signing in; it still checks admin inside.
6. Remaining advisor notes:
   - "RLS enabled, no policy" (INFO) on counters and workshop tables: intended — no direct table access, only through
     the functions above.
   - Leaked password protection: available on the Pro plan only; the site signs in by email link (no passwords).
