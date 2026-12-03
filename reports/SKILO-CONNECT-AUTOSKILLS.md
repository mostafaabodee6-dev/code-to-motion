# Skilo Connect & AutoSkills

Implementation and verification report — 2026-12-03

## Architecture inspected

- Public static Astro 7 website; deployed HTML and assets live at repository root.
- `site-src/src/` is the editable website source; `site-src/build-ci.sh` rebuilds deployed files.
- `cloudflare/worker.js` handles dynamic catalog item pages, redirects and MCP.
- Existing `cloudflare/mcp.js` uses stateless Streamable HTTP with JSON responses.
- Catalog: 1,024 item/card shards, 512 term-index shards, shared compatibility and license metadata.
- CLI source: `site-src/public/cli/skilo.mjs`, distributed copy: `cli/skilo.mjs`, npm manifest: `npm/package.json`.
- Existing CI validates generated pages and promotes tested `main` to `production`.

No database, identity provider or new user account is needed for this feature.

## Delivered

1. `/connect/`: bilingual Arabic/English, RTL/LTR, existing theme and design tokens; nine client choices; official documentation links; copyable setup; native Cursor and VS Code connection links; live server/catalog checks; recommendation form; installation-plan review; safe discovery prompts; official CLI download.
2. Public navigation entry shared with the mobile drawer, visible mobile action, and homepage hero CTA.
3. `/docs/autoskills/`: bilingual tools, operation, privacy, threat boundaries, limits and troubleshooting.
4. Added `search_skills`, `recommend_skills`, `get_skill`, `check_compatibility`, `scan_skill`, `install_plan`, `search_agents`, `search_prompts`, `check_updates`. All six legacy tools remain available: 15 tools total.
5. Explainable deterministic ranking based on framework/language/requirement term matches, tool compatibility and catalog quality. At most four signals, bounded shard fan-out; no model API or project upload.
6. CLI 1.2.0: full SHA-256 validation, source/license/compatibility validation, stricter path and lock validation, symlink/hard-link/special-file checks covering skill files, lockfiles and backup directories, update checks, recommendations, compatibility/install-plan review. Existing install/update/remove/doctor functionality retained.
7. Known injection and execution patterns block automatic installation. Content is never executed. Source, license and compatibility checks fail closed.
8. Real `/mcp/health`, catalog read budgets, byte-limited request streaming, strict tool schemas, Origin validation, Cloudflare rate-limit binding, native Static Assets edge caching and an optional aggregate Analytics Engine hook/binding. No request text is logged by the application; invocation logs are disabled.
9. SEO title, description, canonical URL and inherited Open Graph/structured metadata; connection and public documentation pages added to the static sitemap.
10. Build path discovery works both inside this repository and in the existing isolated CI build layout.

## Production and npm checks before implementation

- Actual production `POST https://skilo.site/mcp` initialized successfully with protocol `2025-06-18`, server `skilo`, version `1.0.0`.
- `npm view skilo name version repository dist.integrity --json` returned npm `E404` on 2026-12-03.
- Therefore the UI does **not** advertise `npx skilo`, and this change does not publish or reserve an npm package.
- Download/install plans use `https://skilo.site/cli/skilo.mjs` and `node skilo.mjs …`.
- New one-click actions and CLI download are enabled only after the browser verifies deployed v2 health and the real tool list. A server response is never labelled as an editor connection.

## Client verification matrix

| Client | Setup evidence | Actual verification |
|---|---|---|
| Official MCP TypeScript SDK 1.32.2 | Official StreamableHTTPClientTransport | Initialize, tool listing, all nine new tool calls and invalid-path rejection pass locally |
| Codex CLI 0.172.0-alpha.2 | OpenAI official MCP instructions | `mcp add`, `mcp get`, `mcp list` tested with an isolated temporary config; no authenticated model/tool session |
| Claude Code | Official Claude Code MCP docs | Configuration reviewed; native end-to-end client not tested |
| Cursor | Official MCP install-link docs | JSON/link generation and browser selection/copy tested; native client not tested |
| VS Code | Official MCP configuration/API docs | JSON/link generation and browser selection/copy tested; native client not tested |
| Claude Desktop | Official custom remote connector docs | Manual connector URL/instructions; native client not tested |
| Gemini CLI | Official HTTP MCP documentation (`httpUrl`) | Configuration reviewed; native client not tested |
| Cline | Official remote Streamable HTTP example | Configuration reviewed; native client not tested; `autoApprove` remains empty |
| Windsurf | Original official docs redirect to a newer product documentation tree | Manual remote URL only; no speculative JSON; version-specific support not certified |
| Other clients | MCP transport specification | Endpoint only; no blanket support claim |

Primary documentation reviewed:

- https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
- https://code.claude.com/docs/en/mcp
- https://developers.openai.com/learn/docs-mcp
- https://cursor.com/docs/context/mcp/install-links
- https://code.visualstudio.com/docs/agents/reference/mcp-configuration
- https://code.visualstudio.com/api/extension-guides/ai/mcp
- https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp
- https://geminicli.com/docs/tools/mcp-server/
- https://docs.cline.bot/mcp/mcp-overview
- https://docs.windsurf.com/windsurf/cascade/mcp
- https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

## Verified tests

- 32 existing Python sync/data unit tests: pass.
- 14 Node Worker/MCP/security tests: pass, including typed searches, recommendations, all new tools, full hashes/update detection, strict schemas, unsafe paths, known injection, hostile origins, Unicode byte-size limits, rate rejection/failure and failed health probes.
- 6 CLI integration tests: pass, including install/dry-run/no-approval refusal, lock hashes, symlinks, removal, tampered lock paths, backup containment, update approval, local edit detection, update checks and Windsurf folder/metadata plan verification and hard-link overwrite prevention.
- Official MCP SDK: initialize/listTools/all nine new tools/invalid path: pass against local Worker.
- Playwright/Chromium 158: public page without login, all nine client selectors, copying, real recommendations, exact-plan display, health failure/recovery, homepage CTA, public docs, no page exceptions, horizontal containment at 375/768/1440 pixels in RTL and LTR: pass.
- Additional verification: existing browser suite passes 26 pages × 3 viewports; Connect passes axe WCAG 2 A/AA serious/critical checks and theme switching.
- Lighthouse 12, local Chromium 158, desktop/provided throttling: `/connect/` and `/docs/autoskills/` each score 100 performance / 100 accessibility / 100 SEO; CLS 0.0011 / 0.0066. A non-scoring accessible-name/visible-label manual audit remains in the inherited shared chrome. These are local lab values, not field performance.
- Astro production build: 2,628 pages successfully built.
- Static site validation: 2,633 HTML pages checked; data, licenses, internal links and sitemap: pass.
- Wrangler 4.170.0 dry-run: Worker bundles successfully with rate-limit, Analytics Engine and asset bindings. Final binding verification is part of deployment.

These are local implementation checks, not a claim that all native editors were installed and tested or that the new version is already live.

## Deploy

The branch-scoped `Build Skilo Connect` workflow rebuilds all generated navigation pages, runs security/data/CLI/SDK/browser checks and commits tested generated output to the feature branch. This avoids uploading hundreds of megabytes of HTML through the connector. Review/merge the feature PR only after successful checks.

Existing release path:

1. Merge the feature to `main` after the generated build and checks pass.
2. Existing `Site checks` promotes the tested commit to `production`.
3. Cloudflare Workers Builds must use `production`, repository root, and `wrangler.jsonc`; keep its existing domain routes.
4. Ensure the account's rate-limit namespace `1001` is appropriate and not shared unintentionally. It is configured for 120 requests per 60 seconds per network key per Cloudflare location.
5. Analytics Engine is optional and its binding is disabled by default. Enable Analytics Engine in the Cloudflare account first, then uncomment `analytics_engine_datasets` in `wrangler.jsonc` to activate the `skilo_connect` dataset. Until then, the feature works and health honestly reports analytics disabled. No third-party tracking or account is required.
6. Verify `GET https://skilo.site/mcp/health`: `status=ok`, `version=2.0.0`, `cli.download_available=true` and expected rate/analytics bindings.
7. Run `node tests/prod/connect.mjs https://skilo.site` and `node tests/prod/smoke.mjs https://skilo.site`. Existing Production check now performs both.
8. Open `/connect/` logged out and test an actual client connection before claiming native client certification.

Manual equivalent from a clean checkout (requires an already authorized Cloudflare CLI/account):

```bash
bash site-src/build-ci.sh /tmp/skilo-connect-build
bash tests/run_all.sh --quick
npx wrangler deploy --dry-run
npx wrangler deploy
```

No Cloudflare account keys or npm publishing credentials are included. Do not publish an npm package until ownership, repository metadata, integrity, provenance and the exact release have been verified. The existing manual npm publishing workflow remains manual; both manifests are now version 1.2.0.

Rollback: revert the feature merge, let required checks promote the reverted commit, and redeploy through the existing Cloudflare path. Remove the optional Analytics Engine binding if reverting just runtime configuration. Installed user skills are local and are not touched by website rollback.

## Remaining limitations

- No full native editor integration certification yet. Official SDK protocol tests and documented setup are separate evidence.
- npm distribution is unavailable; public CLI download is implemented instead. No placeholder npm command is presented.
- MCP remains read-only. A website cannot install on a visitor's disk; the local agent/CLI requires explicit approval. Agent compliance with the ready-to-copy prompt depends on the host client; the CLI enforces its own confirmation boundary.
- Single-file SKILL.md installation only. Supporting assets, scripts, full skill bundles, dependency installation and arbitrary execution are intentionally unsupported.
- Known-pattern security scanning cannot eliminate novel or obfuscated prompt injection. Review every skill. No signing key or cryptographic upstream author attestation exists.
- Source validation checks reviewed HTTPS hosts; it does not authenticate repository owners. License checks use the existing catalog's redistribution declaration, not independent legal verification.
- Full SHA-256 is calculated from the catalog text and verified locally; catalog scan provenance still includes the legacy 12-character published hash. This detects transfer/plan mismatches but not compromise of the same trusted publishing service.
- Recommendation matching is bounded and lexical; no vector/semantic model, automatic dependency graph analysis or evaluation-based quality certification.
- Cloudflare rate limits are approximate and local to an edge location, not a strict worldwide quota. Shared networks share their quota; development fallback is isolate-local.
- Health is a real point-in-time asset check; no historical uptime SLA, synthetic tests from multiple regions, or external alert delivery is configured.
- Aggregate analytics depend on the deployed Cloudflare binding. Hosting-provider metadata and retention follow the account's Cloudflare policy.

## Deployment fix — Analytics Engine prerequisite

The production build uploaded its assets successfully but Cloudflare rejected the Worker version with API error `10089`: Analytics Engine is not enabled on this account. The default configuration now leaves the optional `MCP_ANALYTICS` binding commented out. No account login, subscription activation or credential changes are needed for this deployment fix.

The analytics implementation remains available for later activation. `/mcp/health` reports `analytics: "disabled"` while the binding is absent; no analytics statistics are fabricated. Rate limiting, live health checks, caching, read-only MCP tools and CLI approval protections remain active. Aggregate usage analytics are a remaining limitation until the account feature is enabled and the binding is restored.

Validation after the configuration fix: 13 Worker/MCP/security tests passed, and Wrangler 4.170.0 dry-run successfully bundled the Worker with rate-limit and static-asset bindings, without requiring Analytics Engine. Live rollout is verified separately after the new deployment completes.

سبب فشل النشر كان عدم تفعيل Analytics Engine في حساب Cloudflare، وليس فشل بناء الموقع. أصبح ربط التحليلات اختياريًا، وتُظهر صفحة الصحة أنه معطل إلى أن يفعّله مالك الحساب. بقية وظائف الربط والترشيح والأمان تستمر بالعمل.

## Production runtime correction — catalog caching

A live protocol check initialized MCP successfully but `search_skills` returned JSON-RPC internal error HTTP 500. The catalog wrapper added `cache.match` and `cache.put` around every Static Assets read. Cloudflare counts Cache API calls against subrequest limits, while Static Assets already provides its own version-aware edge cache. The wrapper now relies on native asset caching, deduplicates concurrent reads within the request and caps asset reads at 45. Recommendation fan-out is capped at five card shards per signal to remain within that budget. Sanitized error logging records only an error class, never request text or identifiers.

Validation: 14 Worker/MCP/security tests, six CLI tests, the official SDK's nine-tool integration and static link/data/sitemap validation pass locally. The regression test simulates cache-call overhead, verifies no redundant Cache API calls occur, checks concurrent read deduplication and enforces the hard read budget. A fresh production SDK check follows rollout; native editor certification remains separate.

## Guided setup and project plans — 2026-12-03

The public `/connect/` flow now guides client selection, configuration and a read-only test run inside the chosen client. A manual success confirmation is labeled as the user's report, resets when the client changes, and is never persisted or included in shared links. The browser health check remains independent. The evidence panel distinguishes documentation review, official SDK protocol coverage and incomplete native-client testing.

Editable presets cover Next.js, Expo, Remotion and UI design. Recommendations default to three, deduplicate normalized titles and penalize already-covered stack/task signals. Each suggestion explains overlap; deterministic lexical ranking is still bounded to four signals and five card shards per signal. Presets are search summaries, not pre-vetted or automatically installed bundles.

Installation plans show compatibility, license, source, destination files, metadata/backup paths and warnings in readable text. Full SHA-256 and JSON remain expandable. Selection and personalized prompts never authorize installation. No local write, download, install, update or removal is triggered by these controls.

Local saving is explicit and uses `skilo-connect-plan-v1` in localStorage. Shared plans carry versioned bounded data in a URL fragment: three editable summary fields, an allowlisted client and at most three validated IDs. Unknown properties are stripped; malformed, oversized and unsafe IDs are rejected. The fragment is not sent in HTTP requests, but browser history, recipients and browser extensions can read it. Existing copied links cannot be revoked. Never include credentials. Restoring a plan does not automatically send the summary to MCP; health checks run independently. Fresh source/license/hash/compatibility checks and explicit human approval are required before installation.

Deployment uses the existing GitHub Actions build, generated static assets and Cloudflare Worker. `bash site-src/build-ci.sh` builds pages; `bash tests/run_all.sh` validates them. The Connect feature workflow is scoped to `feat/connect-guided-setup` and commits tested generated output before merge. Production health and the official SDK smoke scripts verify the deployed endpoint after rollout. Analytics Engine remains optional and disabled; npm publication and native-client certification remain separate limitations.

### Guided setup validation results

- Production build: 2,628 pages; generated data/link/sitemap validator: 2,633 HTML pages and 7,646 deployable files passed.
- Node Worker/MCP/security/share-state tests: 17 passed. Python catalog/sync tests: 32 passed. CLI integration: six passed.
- Official MCP SDK: initialize, listTools, all nine AutoSkills tools and invalid-path handling passed locally against the Worker.
- Connect Chromium tests: all nine client selectors, clipboard, recommendations, readable plans, manual confirmation reset, local save/restore/delete, share-link restore including same-tab fragment navigation, inert injected HTML, Arabic/English at three widths, theme changes, failed-health recovery and axe serious/critical checks passed.
- Existing browser regression suite: 26 pages × three viewports passed, including catalog search, tool picker, item pages and themes.

Native-client end-to-end certification remains unavailable. A manually confirmed client test is never represented as an automated result. Aggregate analytics remain disabled. npm publication has not been performed. Live rollout checks are recorded after merge; local results alone do not establish production status.

The existing account currently deploys successful main-branch builds and receives an additional production-branch promotion. A later secondary Cloudflare build previously failed, while the live main deployment and production protocol tests succeeded. The connected Cloudflare credentials do not grant Workers CI Read or Workers script permissions, so those Cloudflare build logs/settings cannot currently be inspected or changed through this connection. This is a deployment-administration limitation, separate from the working public endpoint; no root cause is asserted without the failed build log.
