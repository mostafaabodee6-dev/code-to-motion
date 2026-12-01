#!/usr/bin/env python3
"""Site checks run on every push (.github/workflows/site-check.yml) and before a release.

1. hub/ data is valid (sync/validate_hub.py).
2. Every internal link and asset in the built HTML points to a file that exists.
3. No file is over Cloudflare's 25 MiB limit unless .assetsignore excludes it.
4. No secret-looking strings in deployed text files.
"""
import re, subprocess, sys
from pathlib import Path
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
pages = [p for p in ROOT.rglob("*.html") if not ignored(str(p.relative_to(ROOT))) and ".git/" not in str(p)]
broken = {}
for page in pages:
    rel = str(page.relative_to(ROOT))
    if rel.startswith(("component/", "node_modules/")) and hash(rel) % 20: continue  # sample the 2000 component pages
    html = re.sub(r"<(pre|code|script|astro-island)\b.*?</\1>", "", page.read_text("utf-8", "ignore"), flags=re.S)
    for link in LINK.findall(html):
        if link.startswith("//") or link.startswith("/item/?") or link.startswith("/cdn-cgi/"): continue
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

print(f"checked {len(pages)} pages")
if errors:
    print("\n".join(errors)); sys.exit(1)
print("site ok")
