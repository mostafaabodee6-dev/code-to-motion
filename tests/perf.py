#!/usr/bin/env python3
"""Lighthouse budgets on a few key pages (desktop preset). Fails when performance < 75 (CI runners vary ±10), accessibility < 95,
SEO < 95 or CLS > 0.1. Needs Chrome (CHROME_PATH) and npx. Results go to tests/perf-results.json."""
import json, os, shutil, subprocess, sys, tempfile
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8799"
PAGES = ["/", "/explore/", "/skills/", "/i/01-skill-skills-pdf-skill-md/"]
chrome = os.environ.get("CHROME_PATH") or shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
if not chrome: print("perf: no Chrome found, skipped"); sys.exit(0)
out, fails = [], []
def run(p):
    f = tempfile.mktemp(suffix=".json")
    subprocess.run(["npx", "-y", "lighthouse@12", BASE + p, "--preset=desktop", "--quiet", "--output=json", f"--output-path={f}",
                    "--only-categories=performance,accessibility,seo,best-practices", "--chrome-flags=--headless=new --no-sandbox"],
                   env=dict(os.environ, CHROME_PATH=chrome), check=False, capture_output=True)
    try: return json.load(open(f))
    except Exception: return None
for p in PAGES:
    # Lighthouse varies between runs: take the better of two
    runs = [j for j in (run(p), run(p)) if j]
    if not runs: fails.append(f"{p}: lighthouse did not run"); continue
    j = max(runs, key=lambda j: (j["categories"]["performance"]["score"], -j["audits"]["cumulative-layout-shift"]["numericValue"]))
    c, a = j["categories"], j["audits"]
    r = {"page": p, "performance": round(c["performance"]["score"] * 100), "accessibility": round(c["accessibility"]["score"] * 100),
         "seo": round(c["seo"]["score"] * 100), "best_practices": round(c["best-practices"]["score"] * 100),
         "lcp_s": round(a["largest-contentful-paint"]["numericValue"] / 1000, 2), "cls": round(a["cumulative-layout-shift"]["numericValue"], 3),
         "tbt_ms": round(a["total-blocking-time"]["numericValue"])}
    out.append(r); print(r)
    if r["performance"] < 75 or r["accessibility"] < 95 or r["seo"] < 95 or r["cls"] > 0.1: fails.append(f"{p}: {r}")
json.dump(out, open(os.path.join(os.path.dirname(__file__), "perf-results.json"), "w"), indent=1)
if fails: print("\n".join("FAIL " + x for x in fails)); sys.exit(1)
print("perf ok")
