# Skilo — requirements matrix (Master Upgrade, 125 sources) — 2026-12-02

Data version: CI sync of 2026-12-02 03:48 UTC, commit b9f37d9d (bot), code at 0c334fdc. Production: https://skilo.site.
Statuses: COMPLETED · PARTIAL · NOT_STARTED · BLOCKED. Evidence is a file, a test, a CI run or a live URL.

| # | Requirement | Status | Evidence / gap |
|---|---|---|---|
| 3 | Audit, baseline numbers re-checked | COMPLETED | Old report numbers re-measured: total 18,587 (ea6a486c) → 26,494; MCP Registry 1,834; review 1,716; Arabic 626. reports/PERF.md baseline. |
| 3 | Partial sync never deletes other sources | COMPLETED | run(): other sources load from state or the published hub; tests; CI sync with `sources` input. |
| 3 | Pages rebuilt automatically | COMPLETED | Item pages are rendered by the Worker from data; sitemaps written by the sync. No manual rebuild. |
| 3 | Old links | COMPLETED | /code-to-motion/*, /item/?id=, /mcps/, /i/59-… → /i/95-… redirects (tests/worker.test.mjs). |
| 3 | Review decisions persist | COMPLETED | Supabase ctm_hub_decisions + ctm_hub_decision_log (trigger); applied in write(). |
| 3 | Changes on a reviewable branch | PARTIAL | Pushed to main; `production` branch only moves after CI passes. Cloudflare still deploys from main until its branch setting is changed (needs owner). |
| 4 | Types separate from domain and tools | COMPLETED | 17 primary types; categories and tools are separate fields; one count per item. |
| 4 | Subtypes (Subagents, Configurations, Cookbooks…) | PARTIAL | Kept as tags/platform, not separate counted types (avoids double counting). |
| 5 | 125 sources registered, IDs 1–125 kept | COMPLETED | sync/sources.json; test asserts ids 01…125. |
| 6 | Per-source verification, classification, policy | COMPLETED | classification + policy on every source; repository facts from the GitHub API in CI (archived, moved, pushed_at). |
| 6 | Item-level licenses | COMPLETED | Nearest LICENSE per item; content copied only for redistributable licenses and FULL_IMPORT. |
| 6 | Special sources (Databricks, ASE, Adobe, Figma, ElevenLabs, Kiro, Junie, Windsurf, Arabic) | COMPLETED | See notes in sources.json and reports/SOURCES-REPORT.md. |
| 6 | Paid / account / OAuth marked | PARTIAL | `access` shown for hosted MCP servers; not detected for every skill. |
| 7 | Daily sync, manual and single-source runs | COMPLETED | .github/workflows/skilo-sync.yml (cron 03:17 UTC, `sources` input). |
| 7 | Commit SHA tracking, hashing, retries, isolation, rollback | COMPLETED | commit stored per source; 3 retries; failed source keeps last good data; validate_hub blocks big drops. |
| 7 | ETag / Last-Modified | PARTIAL | Not needed for git sources (commit SHA); MCP Registry API fetched in full each day. |
| 7 | Snapshots | PARTIAL | Every sync is a git commit (restorable); no separate snapshot store. |
| 8 | Tool compatibility with evidence | COMPLETED | sync/compat.json: 23 tools, per-type statuses, dated evidence URLs. Per-item tested results: not claimed. |
| 8 | Logos | PARTIAL | Roo, Continue, Goose, Qwen added; ChatGPT/Codex text marks (OpenAI needs permission); Kiro, Aider, Augment initials. |
| 9 | Type pages incl. Powers, Rules, Instructions, Templates, Extensions, Tools, Loops | COMPLETED | /skills/ … /powers/; tool-first picker; e2e test. |
| 9 | Publisher / source pages | COMPLETED | /sources/<id>/ for 126 entries (00–125). |
| 9 | Design system, themes, RTL/LTR | COMPLETED | /design-system/, System/Light/Dark, axe 0 serious issues on 13 pages. |
| 9 | Admin panel redesign | PARTIAL | Functions complete; visual style not moved to the new tokens. |
| 9 | Offline state | NOT_STARTED | No service worker. |
| 10 | Arabic descriptions, labelled | PARTIAL | 626 / 26,494 (2.4%), labelled as AI-assisted. Copilot instructions done (197); Copilot skills and agents (715) still English. |
| 10 | Arabic original section | COMPLETED | /arabic/ (74 items written in Arabic). |
| 11 | Sharded index, lazy loading, caching | COMPLETED | search-<type>.json, 1,024 item shards, Worker cache, /hub/ SWR cache. Per-language/tool shards: not needed yet. |
| 11 | Web Worker search | NOT_STARTED | Search stays under 50 ms on the main thread at this size. |
| 12 | Item URLs, sitemap index, canonical, OG, JSON-LD | COMPLETED | 20,163 indexable pages in 3 item sitemaps; noindex for metadata-only, caution, deprecated, thin. Google-indexed count: unknown (needs Search Console). |
| 13 | Admin review with auth, bulk, log | COMPLETED | Supabase Auth + RLS is_admin(); log table readable by admins only. |
| 14 | Untrusted content handling | COMPLETED | Parser-only sync; escaped Worker HTML; sanitised Markdown; caution flags; security headers. CSP: not set (inline scripts). |
| 15 | Tests in CI, deploy gate | COMPLETED | tests/run_all.sh in site-check.yml and skilo-sync.yml; runs 46804604022 (site checks) and 46804601733 (sync) passed. |

## Needs the owner
1. Cloudflare Workers Builds → production branch `production`.
2. Google Search Console: add skilo.site, submit /sitemap.xml.
3. GitHub Pages: switch off only after checking old links (Settings → Pages → Source: None).
4. Supabase Auth: enable leaked-password protection.
5. Notes for «اختيارات عبدالرحمن»; decide on the 1,716 items in the review queue.
