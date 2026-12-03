# Skilo Local MCP 2.0 — implementation and release

Date: 2026-12-03. Public discovery remains at `https://skilo.site/mcp`. The new local stdio package performs actual project-scoped installation, update and removal after native MCP form elicitation approval.

## Architecture and behavior

- Canonical CLI and bridge source: `site-src/public/cli/skilo.mjs` and `mcp-local.mjs`.
- Shared CLI validation checks reviewed HTTPS hosts, license redistribution declaration, compatibility, scan/full hashes and bounded safe skill paths. `die` now throws, so one invalid MCP call cannot kill the server.
- `mcp --project` requires an explicit absolute directory, canonicalizes it and refuses filesystem roots/home. MCP disallows `--yes`, `--user`, `--force`; tool schemas do not accept approval or arbitrary filesystem paths.
- Nine catalog tools are proxied over HTTPS. Five local tools add preview, installation, update, removal and installed-file hash inventory. Local paths/content are never uploaded automatically.
- Writes are marked non-read-only/destructive. A new native standard form shows each exact plan, file SHA-256, destination, lockfile and preallocated backup path. Default approval is false. Only an accepted form response with true consent permits the frozen plan to execute.
- Missing form capability, decline, cancel, false consent, request cancellation, malformed arguments, concurrent writes, altered local snapshots, unsafe links and unsafe plans block writes. No fallback model argument, token or chat assertion grants consent.
- New files/replacements use per-file atomic rename; replacement/removal content is backed up. Metadata errors attempt rollback. Nothing from skill content is executed. The existing interactive CLI remains available when a client lacks form support.

## Package and website

`npm/package.json` version 2.0.0 pins the official MCP SDK 1.32.2 and Zod 4.6.7. Audit caught a high-severity constrained-collection issue in Zod 3.25.76; the chosen 4.6.7 release clears the audit. Node 20.19+ is required by this package. No lifecycle scripts are defined or permitted in package assembly. Only five allowlisted package files are packed; source credentials and repository data are excluded.

`scripts/build-cli.mjs` checks versions and package contents, builds the npm tarball, publishes generated copies to the static asset tree, and records size/SHA-256/npm integrity in `/cli/release.json`. It never publishes to npm. Build CI generates and commits these binary assets. Health validates the actual tarball against the manifest before advertising availability; altered tarballs fail the local-package check.

The public Connect page prominently distinguishes full local execution from remote discovery. It verifies package health, asks for a real absolute project path, and generates Codex TOML, VS Code JSON or standard stdio JSON. Paths stay in the browser and are excluded from saved/shared summary plans. The configuration starts the exact versioned official website package using npx with lifecycle scripts disabled. The package-download `--yes` does not approve skill file changes. Configuration is disabled until the actual package is verified. No unverified registry command is presented as working.

## Release procedure

1. Run `node scripts/build-cli.mjs` and `npm ci --prefix npm --ignore-scripts`; run the local Worker and CLI/MCP tests. Run the complete website build/browser suite.
2. Merge the tested generated website/Worker assets through the existing feature-build and Site checks workflow. Verify `/connect/`, `/mcp/health`, package hash, and live SDK/catalog calls.
3. The npm publish workflow is manual or triggered by a push to `release/skilo-cli`. It rebuilds the exact allowlisted package, installs the lockfile, audits dependencies, runs CLI/local-MCP integration, authenticates with `NPM_TOKEN`, publishes with provenance, and verifies registry version/repository/integrity.
4. Without npm authentication, publication is blocked. This environment returned ENEEDAUTH from npm whoami. Never claim registry publication until the version and ownership metadata are fetched successfully. Website-hosted tarball installation remains functional independently. Do not create accounts or request secrets in chat; use an interactive npm login or a repository publishing secret configured by the owner.

## Validation scope and limitations

Tests use the official SDK over actual stdio child processes and the real local catalog Worker, including the packed npx entry point, not an in-process tool mock. They cover accept/decline/cancel/false consent, forged approval arguments, actual install/update/remove, backups, edited-file detection, absent capability, unsafe paths/links and changed local metadata. Browser tests cover actual path-based config generation, clipboard, no path in POST bodies, package availability and existing anonymous responsive flows. Full test outcomes and live rollout are recorded after running them.

A trusted host must render and honor elicitation; a malicious client can forge responses. This is an application boundary, not an OS sandbox. A privileged hostile local process swapping directories is outside scope. Atomicity is per file, so abrupt termination between skill and metadata commits can require doctor/backup recovery. Source-host checks and catalog redistribution metadata are not author signatures or independent legal verification. Static scans do not defeat all prompt injection. Only SKILL.md is installed, not supporting assets/scripts/dependencies. Native Codex/editor and Windows end-to-end certification is incomplete; SDK protocol tests do not establish it. Browser-only remote connectors cannot start a process on a visitor's laptop. Analytics remains disabled and rate limiting remains per Cloudflare location.

## Local validation results

- Production Astro build: 2,628 pages. Validator: 2,633 pages and 7,650 deployment assets passed.
- Node Worker/security/share tests: 18 passed. CLI tests: six passed. Local stdio MCP and packed npx integration: four passed. Python sync/catalog tests: 32 passed.
- npm production dependency audit: zero known vulnerabilities after updating Zod.
- Anonymous Connect browser and axe checks passed, including real local package health, actual-path config generation, clipboard and absence of the project path from outgoing POST bodies, plus Arabic/English at three widths, theme controls, remote recommendations, readable plans and shared-state restore.
- Native editor/Windows certification and registry publication are still unverified; no claim of either is made by these local results.

## Registry publication attempt

GitHub Actions `Publish CLI to npm` run 47179471346 built the allowlisted 2.0.0 package, completed the dependency audit, and passed all ten CLI/local-MCP integration tests, including npx package startup. The Publish step then failed at `npm whoami` with ENEEDAUTH; NODE_AUTH_TOKEN was empty. No package was published. A first-party interactive npm login or owner-configured repository publishing credential is required to continue; credentials must not be pasted into chat. This is an authentication blocker, not a package/test failure. The versioned website tarball is the independent installation channel.

The generated feature build and browser/CLI/SDK pipeline passed on run 47180469695. Runner browser selection now uses preinstalled Chrome when available, avoiding repeated OS/browser dependency downloads; the earlier run spent minutes fetching apt graphics/font packages and was superseded. No tests were removed. Existing remote initialize instructions and install plans explicitly point older clients to the local execution setup, while honestly preserving the remote endpoint's lack of device filesystem access.
