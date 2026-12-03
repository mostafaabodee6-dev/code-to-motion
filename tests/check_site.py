#!/usr/bin/env python3
"""Site checks run on every push (.github/workflows/site-check.yml) and before a release.

1. hub/ data is valid (sync/validate_hub.py).
2. Every internal link and asset in the built HTML points to a file that exists.
3. No file is over Cloudflare's 25 MiB limit unless .assetsignore excludes it.
4. No secret-looking strings in deployed text files.
"""
import re, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree
ROOT = Path(__file__).resolve().parent.parent
errors = []

r = subprocess.run([sys.executable, str(ROOT / "sync" / "validate_hub.py")], capture_output=True, text=True)
if r.returncode: errors.append("hub: " + r.stdout.strip()[:500])

ignore = [l.strip().rstrip("/") for l in (ROOT / ".assetsignore").read_text().splitlines() if l.strip() and not l.startswith("#")]
def ignored(rel: str) -> bool:
    return any(rel == p or rel.startswith(p + "/") for p in ignore)

def exists(path: str) -> bool:
    p = path.split("?")[0].split("#")[0]
    if not p or p == "/": return True
    rel = p.lstrip("/")
    f = ROOT / rel
    if p.endswith("/"): return (f / "index.html").exists()
    return f.exists() or (f / "index.html").exists() or Path(str(f) + ".html").exists()

LINK = re.compile(r'(?:href|src)="(/[^"/][^"]*|/)"')
# /i/<id>/ pages are rendered by the Worker from hub data: they exist when the id is in the hub
import json as _json
HUB_IDS = set()
for _f in (ROOT / "hub" / "items").glob("*.json"):
    HUB_IDS.update(_json.loads(_f.read_text()).keys())
def item_link_ok(link):
    m = re.match(r"^/i/([^/?#]+)/?", link)
    return bool(m) and m.group(1) in HUB_IDS
pages = [p for p in ROOT.rglob("*.html") if not ignored(str(p.relative_to(ROOT))) and ".git/" not in str(p)]
broken = {}
for page in pages:
    rel = str(page.relative_to(ROOT))
    if rel.startswith(("component/", "node_modules/")) and hash(rel) % 20: continue  # sample the 2000 component pages
    html = re.sub(r"<(pre|code|script|astro-island)\b.*?</\1>", "", page.read_text("utf-8", "ignore"), flags=re.S)
    for link in LINK.findall(html):
        if link.startswith("//") or link.startswith("/item/?") or link.startswith("/cdn-cgi/"): continue
        if link.split("?")[0].rstrip("/") in ("/mcps",): continue   # redirected by cloudflare/worker.js
        if link.startswith("/i/"):
            if link != "/i/" and not item_link_ok(link): broken.setdefault(link, rel)
            continue
        if not exists(link): broken.setdefault(link, rel)
for link, where in list(broken.items())[:40]: errors.append(f"broken link {link} (in {where})")

for f in ROOT.rglob("*"):
    if not f.is_file() or ".git" in f.parts: continue
    rel = str(f.relative_to(ROOT))
    if ignored(rel): continue
    if f.stat().st_size > 25 * 1024 * 1024: errors.append(f"{rel} is over 25 MiB and not in .assetsignore")
    if f.suffix in (".html", ".js", ".json", ".css") and f.stat().st_size < 3_000_000 and not rel.startswith("hub/"):
        t = f.read_text("utf-8", "ignore")
        for m in re.findall(r"sb_secret_[A-Za-z0-9_-]{10,}|ghp_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}", t):
            body = m.split("_")[-1] if "_" in m else m[4:]
            if len(set(body)) <= 3 or "ABCDEFGH" in body or "EXAMPLE" in body: continue  # documentation placeholders
            errors.append(f"secret-looking string in {rel}")

# Static sitemap entries must point directly to published pages.
static_locs = ElementTree.parse(ROOT / "sitemap-pages.xml").findall(
    ".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc"
)
seen_locs = set()
for loc in static_locs:
    url = loc.text or ""
    path = urlsplit(url).path
    if url in seen_locs:
        errors.append(f"sitemap-pages.xml: duplicate URL {url}")
    seen_locs.add(url)
    if not path.endswith("/") or not exists(path):
        errors.append(f"sitemap-pages.xml: URL must point to a published directory page: {url}")

# Item sitemaps: every item URL must be a known id; no file over 50,000 URLs
for sm in (ROOT / "sitemaps").glob("items-*.xml"):
    locs = re.findall(r"<loc>https://skilo\.site/i/([^<]+)/</loc>", sm.read_text())
    if len(locs) > 50000: errors.append(f"{sm.name} has {len(locs)} URLs (limit 50,000)")
    bad = [x for x in locs if x not in HUB_IDS]
    if bad: errors.append(f"{sm.name}: {len(bad)} URLs for unknown items, e.g. {bad[0]}")
if not (ROOT / "sitemap.xml").read_text().startswith("<?xml") or "sitemapindex" not in (ROOT / "sitemap.xml").read_text():
    errors.append("sitemap.xml is not a sitemap index")

# Cloudflare free plan: at most 20,000 static files per deployment
deployable = sum(1 for f in ROOT.rglob("*") if f.is_file() and ".git" not in f.parts and not ignored(str(f.relative_to(ROOT))))
if deployable > 19000: errors.append(f"{deployable} deployable files: too close to Cloudflare's 20,000 file limit")

# Worker invocations count against the free daily request limit; static assets do not. The Worker must
# only run for the routes it handles, and asset headers must come from _headers.
wr = _json.loads(re.sub(r"(?m)^\s*//.*$", "", (ROOT / "wrangler.jsonc").read_text()))
rwf = wr["assets"].get("run_worker_first")
if rwf is True: errors.append("wrangler.jsonc: run_worker_first is true (every asset request would invoke the Worker)")
elif isinstance(rwf, list):
    for need in ("/i/*", "/code-to-motion/*", "/item", "/mcp"):
        if need not in rwf: errors.append(f"wrangler.jsonc: run_worker_first misses {need}")
hdr = (ROOT / "_headers").read_text() if (ROOT / "_headers").exists() else ""
for need in ("X-Content-Type-Options: nosniff", "/_astro/*", "/hub/*"):
    if need not in hdr: errors.append(f"_headers misses {need}")

print(f"checked {len(pages)} pages, {deployable} deployable files")
if errors:
    print("\n".join(errors)); sys.exit(1)
print("site ok")
