#!/bin/bash
# Rebuilds the static pages from the freshly synced data (used by the daily sync workflow).
# Layout matches local development: <tmp>/dash (site source) next to <tmp>/code-to-motion (this repo),
# because the site reads ../code-to-motion/hub, sync/ and kit/ at build time.
# Public assets are taken from their deployed copies listed in site-src/public-manifest.txt.
# No imported content is executed: the build only reads hub JSON. npm runs with --ignore-scripts.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
node "$ROOT/scripts/build-cli.mjs"
WORK=${1:-$(mktemp -d)}
rm -rf "$WORK/dash"; mkdir -p "$WORK"
ln -sfn "$ROOT" "$WORK/code-to-motion"
cp -a "$ROOT/site-src" "$WORK/dash"
cd "$WORK/dash"
while IFS= read -r f; do mkdir -p "public/$(dirname "$f")"; if [ "$f" != "cli/skilo.mjs" ]; then cp "$ROOT/$f" "public/$f"; fi; done < public-manifest.txt
npm ci --no-audit --no-fund --ignore-scripts >/dev/null
npx astro build > /tmp/skilo-astro.log 2>&1 || { tail -40 /tmp/skilo-astro.log; exit 1; }
grep -E "page\(s\) built" /tmp/skilo-astro.log
python3 post.py dist
cd "$ROOT" && rm -rf _astro i && cp -a "$WORK/dash/dist/." . && git checkout -- logo.png 2>/dev/null || true
rm -rf "$WORK/dash"
echo "site rebuilt from hub data"
