# Skilo — Phase 2 checklist (2026-12-02)

Status of every requirement in `SKILO-Full-Platform-Upgrade.md` (28 sections) and the Phase 2 prompt (15 sections).
Completed = built and tested · Partial = built, with the gap named · Not started · Blocked = needs Abdulrahman.

## Numbers (local full sync, all 86 sources)
- Items: 21,650 (26,229 before removing duplicates). Indexable item pages: 18,739 (was 1,554). Arabic descriptions: 429.
- By type: skills 7,182 · MCP servers 7,097 · prompts 3,549 · examples 1,185 · agents 1,002 · commands 714 · tutorials 212 · instructions 197 · plugins 115 · tools/libraries 100 · settings 88 · workflows 73 · hooks 65 · mods 51 · loops 18 · templates 2.
- Sources: 86 checked, 85 synced, 1 with only an already-listed entry (60 Blender MCP), 1 failing locally (23 MCP Registry API is blocked in the sandbox; it works in GitHub Actions and keeps its last good data).
- Review queue: 1,528. Tools in the compatibility matrix: 23 (20 AI tools + Augment Code, Qwen Code, Aider).
- Per-source numbers: `reports/SOURCES-REPORT.md` and https://skilo.site/sources/<id>/.

## Phase 2 prompt
| # | Requirement | Status | Notes |
|---|---|---|---|
| 1 | 58 new sources | Completed | All 58 checked and registered; content taken per source from its published folders. Adobe: only adobe/skills + the MCP server template. Stripe 37/74 are the same repository: recorded twice, imported once. |
| 2 | Daily sync + automatic deploy | Completed* | Sync → validate → all tests → commit → `production` branch. Item pages and sitemaps come from data, so no rebuild. *Cloudflare Workers Builds must be pointed at the `production` branch (one setting) for the test gate to block deploys. |
| 3 | Indexing & SEO | Completed | Every item has /i/<id>/ rendered by the Worker (title, description, canonical, OG, JSON-LD, server HTML); sitemap index + items sitemaps (10,000 URLs each); noindex for caution/deprecated/thin items; old /item/?id= and /code-to-motion/ links redirect. Indexable ≠ indexed by Google: Search Console submission needed. |
| 4 | Tool logos | Partial | Added official marks for Roo Code, Continue, Goose (from their Apache-2.0 repositories) and Qwen (Simple Icons). ChatGPT/Codex: text marks, because OpenAI's brand page requires permission. Kiro, Aider, Augment: no openly licensed mark found → initials. |
| 5 | Arabic descriptions | Partial | 429 written (labelled as AI-assisted, English original kept under it). No paid translation used. The rest stay English; search works in both languages. |
| 6 | Performance | Completed | Per-type search files loaded in parallel, cards rendered once loaded (no reordering), 48-card pages with "show more", 1,024 data shards, Worker cache for item pages, long cache for /_astro/, short cache + SWR for /hub/, Cloudflare compression, font preload. Before/after Lighthouse in `reports/PERF.md`. Web Worker search not needed at current size. |
| 7 | Content pages rebuilt | Completed | Skills, Agents, Commands, MCP servers, Plugins, Hooks, Workflows, Prompts, Settings, Rules (canonical → Instructions), Instructions, Templates, Extensions, Tools, Examples, Tutorials, Collections, all on hub data. Tool-first picker on installable types; install steps per tool on item pages. |
| 8 | Visual identity | Partial | Design tokens + /design-system/ page, System/Light/Dark theme, type colour rails, tool picker, source pages, focus rings, reduced motion, list/grid view. The admin panel kept its existing look. Impeccable was not run as a tool (it is indexed as a source). |
| 9 | Tests in CI | Completed | `tests/run_all.sh`: sync unit tests, published-data tests, worker tests, links/sitemaps/sizes/secrets, browser E2E (search, tool picker, item, theme), responsive (390/820/1366), axe accessibility, Lighthouse budgets, dependency audit, secret scan. Blocks the sync commit and moves `production` only on success. |
| 10 | Review panel | Completed | Filters (reason/source/type), search, category, tags, compatibility per tool, license reviewed, approve/reject/hide/back-to-review/undo, bulk actions, decision log (DB trigger), decisions applied every sync. Writes protected by Supabase Auth + RLS (is_admin()). |
| 11 | Skilo Originals | Partial | Page rebuilt: workshop links, 15 free files with real sizes, picks, original skills/agents/prompts. Picks have no notes yet: only Abdulrahman can write them. All workshop and download links kept. |
| 12 | Source & publisher pages | Completed | /sources/<id>/ for 87 entries with real numbers, licenses, types, tools, exclusion reasons, errors. Filters: official/community/Skilo/failed/group; explorer status filter: reviewed/unreviewed/deprecated. Publisher logos not used (initials) to avoid unlicensed marks. |
| 13 | Original prompt review | Completed | This file. |
| 14 | GitHub & hosting | Completed* | Repo public, Workers kept, domain/DNS untouched, 5,8xx deployable files (< 20,000), no file > 25 MiB, kit files kept. *GitHub Pages: Abdulrahman turns it off. |
| 15 | Services & cost | Completed | No paid service. Supabase only for likes/views/suggestions/admin review. |

## Original prompt (28 sections)
| # | Section | Status | Notes |
|---|---|---|---|
| 1 | 10 categories | Completed | Keyword scoring + manual review. |
| 2 | Types separate from categories | Completed | 16 types incl. examples and tutorials (kept apart from installable components). |
| 3 | Tool selection | Completed | Statuses from official docs; see sync/compat.json evidence. |
| 4 | Home page | Completed | Calm home; "most used" shows real counts only. |
| 5 | Navigation | Completed | More menu now has Components / Browse / Learn / Skilo. |
| 6 | Search | Partial | Arabic/English, typos, synonyms, Ctrl/Cmd+K, filters (type, category, tool, source, status, license). Missing: sort by newest/popularity (no per-item dates or real popularity data yet). |
| 7 | Component pages | Partial | Name, description, type, tags, source, license, version (commit), compatibility, install, content, copy/save/share, report. Missing: file tree, related items. |
| 8 | Smart install | Partial | Per-tool commands (skills, MCP incl. remote servers, plugins), manual paths. Not split by Windows/macOS/Linux. |
| 9 | Prompt library + builder | Completed | |
| 10 | My Library | Completed | Local only, export/import. |
| 11 | Originals | Partial | See Phase 2 #11. |
| 12 | Collections (17 kits) | Completed | |
| 13 | 28 sources | Completed | All kept; 19, 25, 27 are reference sources (no components). |
| 14 | Sync engine | Completed | Registry, adapters, commit SHA, content hashing, dedupe, retries, error isolation, health, logs, rollback (last good data + validation). ETag: not needed (git commits); GitHub API used only for repository facts. |
| 15 | Sources page | Completed | |
| 16 | Dedupe | Completed | Hash + canonical URL; different items with similar names are not merged. |
| 17 | Auto classification + review | Completed | |
| 18 | Identity | Partial | See Phase 2 #8. |
| 19 | UX | Completed | Breadcrumbs, skeletons, empty/error states, 404, keyboard, axe (no serious issues), reduced motion, no horizontal scroll (tested on 3 sizes). |
| 20 | Cards | Completed | Grid and list. No fake ratings. |
| 21 | Security | Completed | Sanitised Markdown, escaped Worker HTML, caution flags, no imported code run, pinned actions, least-privilege workflows. |
| 22 | Performance | Completed | See reports/PERF.md. |
| 23 | SEO | Completed | No hreflang: Arabic and English share one bilingual URL. |
| 24 | Extra pages | Completed | |
| 25 | Hosting | Completed | |
| 26 | Tests | Completed | See Phase 2 #9. |
| 27 | Phases | Completed | |
| 28 | Final report | Completed | |

## Needs Abdulrahman
1. Cloudflare → Workers & Pages → skilo → Settings → Build → production branch: `production` (so only tested commits deploy).
2. GitHub → Settings → Pages → Source: None (when he is ready).
3. Google Search Console: add skilo.site and submit https://skilo.site/sitemap.xml.
4. Write his notes for «اختيارات عبدالرحمن» (src/data/picks.json).
5. Supabase → Auth: turn on leaked-password protection (advisor warning).
