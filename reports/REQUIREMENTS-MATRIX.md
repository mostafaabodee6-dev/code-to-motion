# Skilo — requirements matrix (Master Upgrade, 183 sources) — 2026-12-02

Data: CI sync commit 7f9d8e6d6 (2026-12-02 11:54 UTC). Code: 958831e70, 838194b96. Production: https://skilo.site
(the `production` branch moves only after every test passes). Statuses: COMPLETED · PARTIAL · NOT_STARTED · BLOCKED.
Previous "completed" claims were re-checked, not copied. Numbers: reports/baseline-183.json (before) and reports/sources-audit.json (after).

## Sources and data

| Requirement | Status | Evidence / gap |
|---|---|---|
| 183 records registered (01–28, 29–86, 87–125, 126–183), ids kept | COMPLETED | sync/sources.json; tests/test_sync.py asserts 183 records, classification and policy on each. |
| Per-source license, classification, import policy, exclusions | COMPLETED | reports/sources-audit.md/.json/.csv (one row per record): 155 OK, 22 link/metadata only, 5 nothing eligible, 2 disabled with reason. |
| Batch-4 rules (§22) | COMPLETED | Pipedream link only; Activepieces/Kestra link; Trigger.dev/Inngest docs; Trail of Bits defensive scope; Venice adult catalog excluded; metadata only for Motion, Better Auth, Tinybird, Datadog, DuckDB, Mailtrap, CodeceptJS, Apollo…; fal.ai community; AWS/Firebase/Docker/Notion/Microsoft deduped (5,149 duplicates merged). |
| Replicate (139), Windmill (153) | BLOCKED | Replicate repo not reachable on 2026-12-02; Windmill has no single repository (per-script rights). Disabled with notes; re-check needed. |
| Translations not counted as separate items | COMPLETED | 965 translated copies folded into their originals (skill 484, command 280, agent 201), shown as "Translations at the source". |
| Unfilled templates excluded | COMPLETED | Arabic Skills Library: 1,189 of 1,500 SKILL.md are empty templates → excluded with reason. |
| Incremental sync; partial sync keeps other sources | COMPLETED | run() loads other sources from state or the published hub; `sources` input in the workflow; tests. |
| Review decisions persist | COMPLETED | Supabase ctm_hub_decisions + log; applied on every sync. |
| Daily automatic build and deploy | COMPLETED | .github/workflows/skilo-sync.yml now rebuilds the static pages (site-src/build-ci.sh, npm --ignore-scripts) → all tests → commit → production. Run 46873526963 passed. Deterministic island ids keep unchanged pages identical. |
| No imported code executed | COMPLETED | Sync reads files only; build reads JSON only; npm --ignore-scripts in CI. |

## Tool compatibility, types, categories

| Requirement | Status | Evidence / gap |
|---|---|---|
| Statuses NATIVE_SUPPORT / COMPATIBLE / REQUIRES_ADAPTATION / EXPERIMENTAL / UNSUPPORTED / UNKNOWN | COMPLETED | sync/compat.json (23 tools, dated evidence links). Per-item "tested" results are not claimed. |
| 10 main categories | COMPLETED | CATEGORIES in sync engine; /categories/. |
| Types counted once (no overlap) | COMPLETED | meta.by_type sums to the total (27,321). |

## The ten features (§20)

| Feature | Status | Evidence / gap |
|---|---|---|
| 20.1 MCP server | COMPLETED | /mcp, six read-only tools, size/length/result limits, tests/worker.test.mjs + official @modelcontextprotocol/sdk client test. Production tested with the official SDK client by .github/workflows/production-check.yml (run 46890937956: initialize, tools/list, search, get, security report, bad id rejected); runs after each deploy and daily. |
| 20.2 CLI | PARTIAL | /cli/skilo.mjs + /docs/cli/; tests/cli.test.mjs (install, dry run, list, doctor, remove, symlink and path refusal). npm package `skilo` prepared (npm/, workflow npm-publish.yml with provenance). Publishing needs the NPM_TOKEN repository secret from the owner's npm account. |
| 20.3 Security badges | COMPLETED | Static scan rules 2026.12-1 on every copied file: clean 12,493 · caution 247 · not scanned 14,581 (text not copied) · blocked 0. Scope, date, rules version and hash on each item; /docs/security-scan/. Never says "safe". |
| 20.4 Best of | PARTIAL | /best/, /best/<category>/, /best/tool/<tool>/: up to 20, criteria published, no filler. Automatic by criteria + editor review 2026-12-02 (sync/best-review.json): category must appear in the title, duplicates merged, wrong-category items removed. |
| 20.5 Quality-first search | COMPLETED | Quality score per item; 1,148 weak items hidden by default in Explore, "show all" toggle; MCP search ranks by quality. |
| 20.6 SEO tool × goal pages | PARTIAL | Tool × category pages only when they differ ≥50% from the generic list (no thin duplicates); hreflang and sitemap. Indexing by Google not verified (needs Search Console). |
| 20.7 What's new + RSS + email | PARTIAL / BLOCKED | /new/ weekly archive and /new/rss.xml (50 items) live. Email: optional, through a free third-party RSS-to-email service the reader signs up to (Skilo stores no email). A Skilo-run newsletter still needs a sending service. |
| 20.8 Arabic page | COMPLETED | /arabic/: Arabic-language items and Arabic descriptions (3,573 items, +603 NVIDIA). Does not claim "first bilingual platform". |
| 20.9 Community feedback | COMPLETED | Works / doesn't work + tool + version + comment, sign-in required, one vote per user per item (primary key), 30/day limit, admin hide, summary without names (Supabase table ctm_item_feedback with RLS). No seeded data. |
| 20.10 Creator profiles | PARTIAL | /publishers/ (95 publishers) from real data; claim via GitHub issue with proof; no verified badges. Claim review is manual. |

## Site, performance, security, CI

| Requirement | Status | Evidence / gap |
|---|---|---|
| Bilingual UI, RTL | COMPLETED | All new pages in Arabic and English; axe 0 serious issues on 23 pages × 3 viewports (tests/e2e.py). |
| Performance | COMPLETED | Lighthouse desktop: home 86, explore 90, skills 97, item 86; CLS ≤ 0.002 (item page fixed 0.112 → 0.000). |
| Cloudflare static-first (§21) | COMPLETED | run_worker_first only for /i/*, /item, /code-to-motion/*, /mcps, /mcp: static files no longer count toward the 100,000 Worker requests/day. Real traffic numbers: BLOCKED (no dashboard/API access). |
| Old links kept | COMPLETED | /code-to-motion/*, /item/?id=, /mcps/ redirects (worker tests). GitHub Pages left running. |
| Secrets and repo safety | COMPLETED | Secret scan in CI; publishable Supabase key only; tracked __pycache__ removed. |
| Supabase advisor warnings | COMPLETED | 42 warnings → 0: definer functions moved to a private schema with invoker wrappers, brute-force and rate limits, input limits (site-src/supabase-security-2026-12.md). Leaked-password protection needs the Pro plan; the site signs in by email link. |
| Tests in CI | COMPLETED | Site checks run 46872565427 and sync run 46873526963 passed: unit (32), worker (7), CLI (2), data/links/sitemaps/sizes, e2e 23 pages, Lighthouse budgets. |
