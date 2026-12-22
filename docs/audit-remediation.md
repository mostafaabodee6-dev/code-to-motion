# Skilo priority remediation — December 2026

## Changes
- Local library is scoped to the authenticated account, or a distinct guest library; unknown/pre-auth sessions cannot write. The old shared browser key is never automatically imported into a user account. A manual recovery export preserves previously saved data.
- Remote library uses optimistic compare-and-swap on updated_at, explicit user filtering, account-switch guards and local edit merging. Deletion markers for prompts/history prevent resurrection.
- Enforced CSP and frame denial for Cloudflare static and Worker-generated HTML; inline scripts and selected legacy CDNs are still allowed. Browser tests must validate admin, workshop, library and assistant; stricter hash/nonce policies can follow.
- Installation assessment requires a clean matching scan, adds high-risk pattern checks, and still requires native approval. Static scanning is not malware certification.
- Failed search asset fetches can retry; deferred search avoids blocking each keystroke, item shard cache is bounded, fixed duplicate Arabic flag in search entry. Unsuccessful queries are no longer sent automatically: an explicit feedback action and basic sensitive-data filters protect privacy.
- Workflow inputs are shell-safe; promotion uses fast-forward pushes and skips stale builds.

## Release
The static deployment root must be rebuilt from source. The branch build workflow produces and tests generated pages; review its latest commit and CI before merging. Do not deploy the old generated bundles as the privacy fix. Verify switching between two real Supabase accounts in the same browser, simultaneous edits on two devices, and native MCP clients. Existing users can download and manually import the legacy unassigned library after review. No SQL change is needed for the existing library table if updated_at is available. Apply repository rulesets requiring CI and review on main/production, accounting for the daily sync bot.

## Later
Remove obsolete generated artifacts via a planned migration preserving public URLs, split large search shards, add visual regression/performance testing and publish only actual reviewed sources. Native applications, new monetization and redesign require separate product decisions; do not enable billing without authorization and a provider.

## Dependency security gate
The first audit detected Vite 6.4.5 (GHSA-p4f5-76q4-ffq7). The audit branch resolves the shared Vite peer to 8.4.5 and regenerates the lockfile with lifecycle scripts disabled, then requires the audit, build, and regression checks to pass before committing the generated files. Do not treat a missing audit response as a clean report. Remaining moderate advisories should receive separate compatibility testing.

## Pre-deployment checkpoint (2026-12-22)
- The pre-change main and production commit is `06c011a76a6a741a174e5f321a456a16fa331284`, preserved and verified in `backup/pre-audit-20261222`. Keep this branch unchanged during rollout. This is a complete Git history/tree snapshot, **not** a backup of Supabase or any external service.
- Before merging: validate the final generated site through Site checks, save/verify a private restorable backup of the actual Skilo database (including schema, auth and user library data), and test real account isolation, concurrent edits, guest data recovery and MCP against a separate staging environment. Do not use real users' production records for test writes. Confirm the deployed Cloudflare version and its rollback available before production promotion.
- If there is an incident, use the previously verified Cloudflare deployment rollback and a normal reviewed revert on main (no force-push to production), then rerun checks; verify any library writes made during rollout before considering a database restore. Database restoration can discard new writes and should not be an automatic action.
- A production database backup and live/staging verification are not confirmed at this checkpoint. Keep the PR open until those gates are met.
