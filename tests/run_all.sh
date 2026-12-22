#!/bin/bash
# Every check that must pass before Skilo is published. Used by CI (site-check.yml, skilo-sync.yml) and locally.
# Usage: bash tests/run_all.sh [--quick]   (--quick skips the browser, accessibility and performance tests)
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== unit: sync engine and published data";  python3 -m unittest discover -s tests -p 'test_*.py'
echo "== unit: worker (routing, item pages, escaping, SEO, MCP hardening)"; node --test tests/worker.test.mjs tests/connect.test.mjs tests/connect-state.test.mjs tests/mcp-hardening.test.mjs tests/assistant.test.mjs tests/skill-policy.test.mjs
node --experimental-strip-types --test tests/library-privacy.test.mjs
echo "== data, licenses, links, sitemaps, file sizes, secrets"; python3 tests/check_site.py
[ "${1:-}" = "--quick" ] && exit 0
node scripts/build-cli.mjs
npm ci --prefix npm --ignore-scripts --no-audit --no-fund
npm audit --prefix npm --omit=dev --audit-level=low
PORT=8799
node tests/serve.mjs $PORT > /tmp/skilo-serve.log 2>&1 & SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for i in $(seq 1 30); do curl -sf -o /dev/null http://localhost:$PORT/ && break; sleep 1; done
AXE_DIR=$(mktemp -d); (cd "$AXE_DIR" && npm pack axe-core@4.10.3 --silent >/dev/null && tar xzf axe-core-*.tgz)
echo "== browser: pages, search, tool picker, item pages, theme, responsive (mobile/tablet/desktop), accessibility (axe)"
python3 tests/e2e.py http://localhost:$PORT "$AXE_DIR/package/axe.min.js"
AXE_PATH="$AXE_DIR/package/axe.min.js" python3 tests/connect-browser.py http://localhost:$PORT
echo "== Skilo CLI against the local server"
SKILO_URL=http://localhost:$PORT node --test tests/cli.test.mjs tests/local-mcp.test.mjs
echo "== performance budgets (Lighthouse, desktop)"
python3 tests/perf.py http://localhost:$PORT
