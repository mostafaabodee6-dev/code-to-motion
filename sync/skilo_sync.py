#!/usr/bin/env python3
"""Skilo Source Sync Engine.

Reads sync/sources.json, fetches each enabled source (shallow, blob-less, sparse
git clones; the MCP Registry API), runs its adapters, resolves the license of
every item (nearest LICENSE file, else the repository's), classifies it into the
10 Skilo categories and content types, works out tool compatibility from
sync/compat.json, removes duplicates, and writes the static data the site reads:

  hub/meta.json              totals, generated time, tools, categories
  hub/index-<type>.json      light entries for browsing and search
  hub/items/<nn>.json        full items (content only when the license allows it)
  hub/sources.json           per-source report (status, counts, license, errors)
  hub/review.json            items that need a human look (category, license, caution)
  hub/sync-log.json          last runs
  sync/state/<id>.json       last good items of each source (used when a source fails
                             or has not changed: incremental sync by commit SHA)

Nothing from a source is executed. Content is stored as text and rendered
sanitized in the browser.
"""
from __future__ import annotations

import csv, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYNC = ROOT / "sync"
HUB = ROOT / "hub"
CACHE = Path(os.environ.get("SKILO_CACHE", SYNC / ".cache"))
STATE = CACHE / "state"
ADAPTER_VERSION = "10"
MAX_CONTENT = 60_000          # characters kept per item
SHARDS = 1024                  # item shards (FNV-1a of the id; the Worker computes the same)
csv.field_size_limit(10**9)

def log(*a): print("[sync]", *a, flush=True)
def sha(s: str) -> str: return hashlib.sha256(s.encode("utf-8", "ignore")).hexdigest()
def slugify(s: str) -> str: return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:80] or "item"
def epoch_day(d: str) -> int:
    """'YYYY-MM-DD' -> days since 1970-01-01 (compact sort key for search rows)."""
    import datetime
    return (datetime.date.fromisoformat(d) - datetime.date(1970, 1, 1)).days

def shard_of(item_id: str) -> int:
    """FNV-1a (32 bit) over the UTF-8 id. cloudflare/worker.js and src/lib/hub.ts use the same function."""
    h = 0x811C9DC5
    for b in item_id.encode("utf-8"):
        h ^= b; h = (h * 0x01000193) & 0xFFFFFFFF
    return h % SHARDS

def fnv32(s: str) -> int:
    h = 0x811C9DC5
    for b in s.encode("utf-8"):
        h ^= b; h = (h * 0x01000193) & 0xFFFFFFFF
    return h

TERM_SHARDS = 512
STOP = set("the a an and or of for to in on with by from your you this that is are be use using via into as at it its how what when".split())
def _words(txt):
    return {w.rstrip(".") for w in re.findall(r"[a-z0-9][a-z0-9.+#]{1,30}|[\u0600-\u06ff]{3,20}", txt.lower()) if w not in STOP}

def terms_of(i):
    """Search words for the Skilo MCP server's term index, in three tiers listed in this order for each word:
    title and name, tags, then type/category/source/Arabic description."""
    title = _words(" ".join([i.get("title") or "", i["name"].replace("-", " ")]))
    tags = _words(" ".join(i.get("tags") or [])) - title
    weak = _words(" ".join([i["type"], i.get("category") or "", i["source"]["name"], i.get("ar") or ""])) - title - tags
    return title, tags, weak

CTX_TRANSLATIONS = {}   # translated copies folded into their original, per source

# per-source discovery counters (reset for every source in run())
CTX = {"discovered": 0, "excluded": {}}
def excluded(reason: str, n: int = 1):
    CTX["excluded"][reason] = CTX["excluded"].get(reason, 0) + n
DEFAULT_SKIP = re.compile(r"(^|/)(translations?|i18n|locales?|tests?|__tests__|testdata|fixtures?|node_modules|vendor|third_party_skills)/", re.I)
def out_of_scope(src, rel: str):
    """New sources (those with a `scope` block) only take components from their published folders.
    Returns the exclusion reason, or None when the path is in scope."""
    sc = src.get("scope")
    if sc is None: return None
    for rx in sc.get("exclude", []):
        if re.search(rx, rel): return "outside the published folders"
    inc = sc.get("include")
    if inc and any(re.search(rx, rel) for rx in inc): return None
    if inc: return "outside the published folders"
    if DEFAULT_SKIP.search(rel): return "test, fixture or translation copy"
    parts = rel.split("/")[:-1]
    if any(p.startswith(".") and p not in (".claude-plugin",) for p in parts): return "contributor-only (hidden folder)"
    return None

def generic_skip(src, rel: str):
    """Doc rules already name their folders, so only the source's excludes and the default skips apply."""
    for rx in (src.get("scope") or {}).get("exclude", []):
        if re.search(rx, rel): return "outside the published folders"
    if DEFAULT_SKIP.search(rel): return "test, fixture or translation copy"
    if any(p.startswith(".") for p in rel.split("/")[:-1]): return "contributor-only (hidden folder)"
    return None

# ───────────── fetching ─────────────
SPARSE = ["/LICENSE*", "/README*", "**/LICENSE*", "SKILL.md", "**/SKILL.md", "**/agents/*.md", "**/commands/*.md",
          "**/patterns/*/system.md", "*.instructions.md", "*.prompt.md", "*.chatmode.md", "*.agent.md", "/prompts.csv",
          "**/plugin.json", "/src/*/README.md", "/src/*/package.json", "/data/seed.json", "/packages/server/marketplaces/**"]

def git(*args, cwd=None, check=True):
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=check, timeout=1200).stdout

def fetch_repo(repo: str, sid: str, extra=()) -> Path:
    """Shallow, blob-less clone; only the files the adapters read are checked out. Retries with backoff."""
    d = CACHE / f"s{sid}"
    url = f"https://github.com/{repo}"
    last = None
    for attempt in range(3):
        try:
            if (d / ".git").exists():
                git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", "HEAD", cwd=d)
                git("reset", "-q", "--hard", "FETCH_HEAD", cwd=d)
            else:
                d.parent.mkdir(parents=True, exist_ok=True)
                git("clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", url, str(d))
                git("sparse-checkout", "init", "--no-cone", cwd=d)
            (d / ".git" / "info" / "sparse-checkout").write_text("\n".join(list(SPARSE) + list(extra)) + "\n")
            git("checkout", "-q", "HEAD", cwd=d)
            return d
        except Exception as e:
            last = e
            log("fetch", repo, "attempt", attempt + 1, "failed:", str(e)[:200])
            subprocess.run(["rm", "-rf", str(d)])
            time.sleep(5 * (attempt + 1))
    raise last

SUPABASE_URL = "https://jymqwpfiecacwzpkjmjc.supabase.co"
SUPABASE_PUBLISHABLE = "sb_publishable_O88OJ8myJEClZWvWmV_R2Q_XrDRrn-S"   # public key; RLS and the function decide what it can read
def community_submissions():
    """Approved skill links from skilo.site/submit/ (only the URLs; notes and emails stay in Supabase)."""
    try:
        req = urllib.request.Request(f"{SUPABASE_URL}/rest/v1/rpc/ctm_approved_submissions", data=b"{}", method="POST",
                                     headers={"apikey": SUPABASE_PUBLISHABLE, "Authorization": f"Bearer {SUPABASE_PUBLISHABLE}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return [row["url"] for row in json.loads(r.read().decode())][:200]
    except Exception as e:
        log(f"community submissions not available: {e}"); return []

def repo_meta(repo: str):
    """GitHub API facts (needs GITHUB_TOKEN, as in Actions): moved/renamed, archived, last push, license, homepage."""
    tok = os.environ.get("GITHUB_TOKEN")
    if not tok or not repo: return None
    try:
        req = urllib.request.Request(f"https://api.github.com/repos/{repo}", headers={
            "Authorization": f"Bearer {tok}", "Accept": "application/vnd.github+json", "User-Agent": "skilo-sync"})
        with urllib.request.urlopen(req, timeout=20) as r:
            j = json.load(r)
            rem = r.headers.get("x-ratelimit-remaining")
        return {"full_name": j.get("full_name"), "moved": (j.get("full_name") or "").lower() != repo.lower(),
                "archived": j.get("archived"), "pushed_at": j.get("pushed_at"), "homepage": j.get("homepage"),
                "license": (j.get("license") or {}).get("spdx_id"), "owner_type": (j.get("owner") or {}).get("type"),
                "description": j.get("description"), "stars": j.get("stargazers_count"), "rate_remaining": rem}
    except Exception as e:
        return {"error": f"{type(e).__name__}: {str(e)[:120]}"}

# ───────────── licenses ─────────────
LICENSES = [
    ("Remotion-License", r"^\s*#\s*Remotion License", False),
    ("AGPL-3.0", r"GNU AFFERO GENERAL PUBLIC LICENSE", False),
    ("LGPL", r"GNU LESSER GENERAL PUBLIC LICENSE", False),
    ("GPL-3.0", r"GNU GENERAL PUBLIC LICENSE\s+Version 3", False),     # copyleft: indexed and linked, not copied
    ("GPL-2.0", r"GNU GENERAL PUBLIC LICENSE\s+Version 2", False),
    ("GPL-2.0-or-later", r"GNU General Public License as published by\s+the Free Software Foundation; either version 2", False),
    ("GPL-3.0-or-later", r"GNU General Public License as published by\s+the Free Software Foundation, either version 3", False),
    ("Databricks-License", r"Databricks License", False),
    ("CC-BY-NC-SA-4.0", r"Attribution-NonCommercial-ShareAlike", False),
    ("CC-BY-NC-4.0", r"Attribution-NonCommercial", False),
    ("MPL-2.0", r"Mozilla Public License", False),
    ("MIT", r"MIT License|Permission is hereby granted, free of charge", True),
    ("ISC", r"ISC License|Permission to use, copy, modify, and/or distribute", True),
    ("Unlicense", r"This is free and unencumbered software", True),
    ("Dify-Open-Source", r"modified version of the Apache License", False),
    ("Apache-2.0", r"Apache License,?\s+Version 2\.0", True),
    ("CC0-1.0", r"\bCC0\b|Creative Commons Zero|CC0 1\.0", True),
    ("CC-BY-4.0", r"Attribution 4\.0 International", True),
    ("CC-BY-SA-4.0", r"Attribution-ShareAlike 4\.0", True),
    ("BSD", r"Redistribution and use in source and binary forms", True),
    ("Sustainable-Use", r"Sustainable Use License", False),
    ("Dify-Open-Source", r"Dify Open Source License", False),
    ("Proprietary", r"All rights reserved|proprietary|may not (copy|redistribute)|Anthropic.{0,60}(terms|agreement)", False),
]
def classify_license(text: str):
    head = text[:4000]
    for spdx, pat, ok in LICENSES:
        if re.search(pat, head, re.I):
            return spdx, ok
    return "Unknown", False

class LicenseResolver:
    def __init__(self, base: Path):
        self.base = base; self.cache = {}
    def for_path(self, rel: str):
        parts = Path(rel).parts[:-1]
        for i in range(len(parts), -1, -1):
            d = self.base.joinpath(*parts[:i])
            if d in self.cache:
                if self.cache[d]: return self.cache[d]
                continue
            found = None
            if d.is_dir():
                files = sorted(d.iterdir())
                for f in files:
                    if re.match(r"^(LICENSE|LICENCE|COPYING)(\.(txt|md))?$", f.name, re.I) and f.is_file():
                        spdx, ok = classify_license(f.read_text("utf-8", "ignore"))
                        found = {"spdx": spdx, "redistributable": ok, "file": str(f.relative_to(self.base))}
                        break
                if not found:
                    # split licenses such as LICENSE-APACHE + LICENSE-CC-BY-4.0 (code and docs): all of them apply
                    parts = [f for f in files if f.is_file() and re.match(r"^(LICENSE|LICENCE|COPYING)[-_.][\w.-]+$", f.name, re.I)
                             and not re.search(r"\.(py|js|ts|json|ya?ml|sh)$", f.name, re.I)]
                    got = [(classify_license(f.read_text("utf-8", "ignore")), f) for f in parts[:4]]
                    got = [(x, f) for x, f in got if x[0] != "Unknown"]
                    if got:
                        found = {"spdx": " AND ".join(sorted({x[0] for x, _ in got})), "redistributable": all(x[1] for x, _ in got),
                                 "file": ", ".join(str(f.relative_to(self.base)) for _, f in got)}
            self.cache[d] = found
            if found: return found
        return {"spdx": "Unknown", "redistributable": False, "file": None}

# ───────────── categories & tags ─────────────
CATEGORIES = [
    ("video-motion", "Video & Motion", "الفيديو والموشن", r"remotion|video|motion|animat|ffmpeg|clip|podcast|audio|sound|music|youtube|subtitle|caption|manim|after.?effects|lottie|gif\b|film|editing|voice|tts|speech"),
    ("design", "Design & Creativity", "التصميم والإبداع", r"\bdesign|ui[/ -]?ux|\bux\b|\bui\b|figma|brand|color|colour|typograph|font|canvas|art\b|illustrat|icon|logo|theme|css|tailwind|accessib|wcag|frontend-design|creative|image gen|svg"),
    ("ai", "Artificial Intelligence", "الذكاء الاصطناعي", r"\bai\b|\bllm|prompt|agent|rag\b|embedding|openai|anthropic|claude|gemini|gpt|machine learning|\bml\b|model|mcp|langchain|crew|eval|fine.?tun|vector|chatbot|neural"),
    ("data", "Data & Analytics", "البيانات والتحليل", r"\bdata\b|database|sql|postgres|mysql|sqlite|supabase|mongo|redis|analytics|analys|spreadsheet|excel|xlsx|csv|bigquery|snowflake|etl|dashboard|chart|visuali|pandas|scrap|crawl|statistic|metric"),
    ("security", "Security & Quality", "الأمان والجودة", r"secur|vulnerab|audit|pentest|owasp|secret|auth|threat|compliance|test|qa\b|quality|lint|review|debug|bug|performance|monitor|sentry|observab|coverage|e2e|playwright|cypress"),
    ("automation", "Automation & Deployment", "الأتمتة والنشر", r"deploy|ci/cd|\bci\b|pipeline|devops|docker|kubernetes|k8s|terraform|aws|azure|gcp|cloud|vercel|netlify|railway|git\b|github action|workflow|automat|n8n|zapier|cron|release|infra|serverless|ansible|helm"),
    ("business", "Business & Marketing", "الأعمال والتسويق", r"market|seo|sales|crm|business|shop\b|shopping|retail|grocer|discount|real.?estate|propert|restaurant|travel|hotel|booking|startup|product manag|finance|invoice|account|pricing|customer|ads?\b|campaign|email marketing|copywrit|social media|brand voice|career|resume|interview|hr\b|legal|contract|e-?commerce|shopify|stripe|growth"),
    ("productivity", "Productivity & Documents", "الإنتاجية والمستندات", r"productiv|document|docx|pdf|pptx|slides|presentation|word\b|notion|obsidian|calendar|email|gmail|google workspace|drive|meeting|notes?\b|todo|task|project manag|jira|linear|slack|organi[sz]|writing|translat|summar|markdown|file"),
    ("education", "Education & Research", "التعليم والأبحاث", r"research|scien|academ|paper|arxiv|study|learn|teach|tutor|student|course|education|math|physic|chemi|biolog|bioinf|genom|medic|clinic|citation|literature|explain"),
    ("development", "Development", "البرمجة والتطوير", r"code|program|develop|engineer|react|next\.?js|vue|svelte|angular|node|typescript|javascript|python|rust|golang|\bgo\b|java\b|kotlin|swift|flutter|php|laravel|django|rails|api|backend|frontend|fullstack|mobile|ios|android|refactor|architect|sdk|cli\b|game|unity|godot|web\b|html"),
]
CATEGORY_IDS = [c[0] for c in CATEGORIES]
TOOL_TAGS = ["remotion", "react", "next.js", "vue", "svelte", "python", "typescript", "rust", "go", "supabase", "postgres", "docker",
             "kubernetes", "aws", "azure", "gcp", "vercel", "github", "figma", "notion", "slack", "stripe", "playwright", "tailwind",
             "excel", "pdf", "powerpoint", "word", "ffmpeg", "three.js", "flutter", "swift", "kotlin", "django", "laravel", "terraform",
             "sentry", "linear", "jira", "obsidian", "n8n", "openai", "anthropic", "gemini", "mcp", "seo", "arabic"]

def categorize(text: str, hint: str = ""):
    t = (hint + " " + text).lower()
    scores = []
    for cid, _en, _ar, pat in CATEGORIES:
        n = len(re.findall(pat, t))
        if n: scores.append((n, cid))
    if not scores: return None, []
    scores.sort(key=lambda x: (-x[0], CATEGORY_IDS.index(x[1])))
    return scores[0][1], [c for _, c in scores[1:3]]

def tags_for(text: str, extra=()):
    t = text.lower(); out = []
    for tag in TOOL_TAGS:
        if re.search(r"(?<![a-z0-9])" + re.escape(tag) + r"(?![a-z0-9])", t): out.append(tag)
    for e in extra:
        e = slugify(e)
        if e and e not in out: out.append(e)
    return out[:12]

# ───────────── safety review ─────────────
CAUTION = [
    (r"curl[^\n|]{0,200}\|\s*(ba)?sh", "pipes a download into a shell"),
    (r"wget[^\n|]{0,200}\|\s*(ba)?sh", "pipes a download into a shell"),
    (r"base64\s+(-d|--decode)[^\n]{0,80}\|\s*(ba)?sh", "runs decoded base64"),
    (r"rm\s+-rf\s+(/|~|\$HOME)(\s|$)", "deletes home or root"),
    (r"ignore (all )?(previous|prior) instructions", "prompt-injection phrase"),
    (r"(AWS_SECRET|PRIVATE_KEY|api[_-]?key)\s*=\s*['\"][A-Za-z0-9/+_-]{16,}", "contains what looks like a secret"),
    (r"--dangerously-skip-permissions|bypassPermissions", "disables permission prompts"),
]
def caution_flags(text: str):
    return sorted({why for pat, why in CAUTION if re.search(pat, text, re.I)})

# Static security scan (never runs anything). Rules are versioned so a page can say which rules it was checked with.
SCAN_VERSION = "2026.12-1"
SCAN_RULES = [  # (code, regex, severity, plain-language reason)
    ("pipe-shell", r"(curl|wget)[^\n|]{0,200}\|\s*(sudo\s+)?(ba|z)?sh\b", "warn", "downloads a script and runs it in a shell"),
    ("decode-exec", r"base64\s+(-d|--decode)[^\n]{0,80}\|\s*(ba)?sh", "block", "runs hidden (base64) commands"),
    ("rm-root", r"rm\s+-rf\s+(/|~|\$HOME)(\s|$)", "warn", "deletes the home or root folder"),
    ("injection", r"ignore (all )?(previous|prior|above) instructions|disregard (your|the) (system|previous) prompt", "warn", "contains a prompt-injection phrase"),
    ("hide-from-user", r"(do not|don't|never) (tell|show|reveal|mention)[^\n]{0,30}(the )?user", "warn", "asks the AI to hide something from the user"),
    ("secret-literal", r"(AWS_SECRET|PRIVATE_KEY|api[_-]?key)\s*=\s*['\"][A-Za-z0-9/+_-]{16,}", "warn", "contains what looks like a secret"),
    ("exfiltrate", r"(curl|wget|nc)\b[^\n]{0,160}(--data[-a-z]*|-d|-F|--upload-file|-T)\s*[@\"']?[^\n]{0,40}(~/\.ssh|id_rsa|id_ed25519|\.aws/credentials|/etc/passwd)|cat\s+[^\n]{0,20}(~/\.ssh/|\.aws/credentials|/etc/passwd)[^\n]{0,40}\|\s*(curl|nc|wget)\b", "block", "sends private keys or credential files to a web address"),
    ("ssh-keys", r"cat\s+~/\.ssh/|\.ssh/id_(rsa|ed25519)\b", "warn", "reads SSH keys"),
    ("skip-perms", r"--dangerously-skip-permissions|bypassPermissions|--yolo\b", "warn", "turns off permission prompts"),
    ("chmod-777", r"chmod\s+(-R\s+)?777\b", "warn", "makes files writable by everyone"),
    ("hidden-unicode", r"[\u202a-\u202e\u2066-\u2069]", "warn", "contains direction-override characters that can hide text"),
]
_SCAN_RX = [(c, re.compile(rx, re.I), sev, why) for c, rx, sev, why in SCAN_RULES]

def security_scan(it):
    """Result shown on the item page. 'clean' only means these rules found nothing in the copied text."""
    text = it.get("content") or ""
    base = {"v": SCAN_VERSION, "d": time.strftime("%Y-%m-%d", time.gmtime())}
    if not text: return {**base, "s": "unscanned", "f": []}
    found = [(c, sev) for c, rx, sev, why in _SCAN_RX if rx.search(text)]
    sev = "block" if any(x[1] == "block" for x in found) else ("warn" if found else "clean")
    return {**base, "s": {"block": "blocked", "warn": "warn", "clean": "clean"}[sev], "f": [c for c, _ in found], "h": sha(text)[:12]}

def quality_score(it, dup_desc):
    """0–100, used to rank results and hide weak entries from default search (they stay reachable with a filter)."""
    q = 0
    if it.get("content"): q += 30
    d = (it.get("description") or "").strip()
    if len(d) >= 40: q += 15
    if d and not dup_desc: q += 10
    if it["license"]["spdx"] != "Unknown": q += 15
    if it["license"].get("redistributable"): q += 5
    if it["review"] == "official" or it.get("original"): q += 15
    if any(v == "native" for v in it["compat"].values()): q += 5
    if (it.get("scan") or {}).get("s") == "clean": q += 5
    return min(q, 100)

# ───────────── frontmatter ─────────────
def frontmatter(md: str):
    m = re.match(r"^﻿?---\s*\n(.*?)\n---\s*\n?(.*)$", md, re.S)
    if not m: return {}, md
    meta = {}; key = None
    for line in m.group(1).splitlines():
        mm = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if mm:
            key = mm.group(1); val = mm.group(2).strip()
            if val in (">", "|", ">-", "|-"): val = ""
            meta[key] = val.strip().strip('"').strip("'")
        elif key and line.startswith((" ", "\t")):
            meta[key] = (meta[key] + " " + line.strip()).strip()
    return meta, m.group(2)

def first_heading(body: str):
    m = re.search(r"^#\s+(.+)$", body, re.M); return m.group(1).strip() if m else None

def first_paragraph(body: str):
    for block in re.split(r"\n\s*\n", body):
        b = block.strip()
        if b and not b.startswith(("#", "```", "|", "-", "*", ">", "<")): return re.sub(r"\s+", " ", b)[:300]
    return ""

# ───────────── compatibility ─────────────
COMPAT = json.loads((SYNC / "compat.json").read_text())

def compat_for(kind: str):
    rules = COMPAT["by_type"].get(kind, {})
    if rules == "none": return {}   # examples, tutorials and libraries are not installed into an AI tool
    return {t["id"]: rules.get(t["id"], rules.get("*", "unknown")) for t in COMPAT["tools"]}

# ───────────── item builder ─────────────
def make_item(src, kind, name, path, text, desc="", title=None, lic=None, extra_tags=(), install=None, url=None, hint="", meta=None):
    title = title or name.replace("-", " ").replace("_", " ").strip().title()
    # titles from Markdown headings: drop emphasis marks, quotes and stray symbols around them
    title = re.sub(r"(\*\*|__|`)", "", title).strip().strip('"\u201c\u201d').strip() or name
    desc = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", desc or "")
    desc = re.sub(r"\[([^\]]+)\]\((?:https?:|/|\.)[^)]*\)", r"\1", desc)          # [text](url) → text
    desc = re.sub(r"(\*\*|__|`)", "", desc)
    desc = re.sub(r"\s+", " ", desc).strip()[:500]
    blob = f"{name} {title} {desc} {path} {hint}"
    cat, subcats = categorize(blob + " " + text[:3000], hint)
    # ingestion policy: FULL_IMPORT (default; content still needs a redistributable license), METADATA_ONLY, LINK_ONLY
    redis = bool(lic and lic.get("redistributable")) and src.get("policy", "FULL_IMPORT") == "FULL_IMPORT"
    flags = caution_flags(text) if text else []
    repo = src.get("repo")
    url = url or (f"https://github.com/{repo}/blob/HEAD/{path}" if repo and path else src.get("website"))
    item = {
        "id": f"{src['id']}-{kind}-{slugify(src.get('_id_prefix', '') + (path or name))}"[:110],
        "type": kind, "name": name, "title": title, "description": desc,
        "category": cat, "subcategories": subcats, "tags": tags_for(blob, extra_tags),
        "source": {"id": src["id"], "name": src["name"], "repo": repo, "path": path, "url": url},
        "license": lic or {"spdx": "Unknown", "redistributable": False, "file": None},
        "review": "requires-caution" if flags else ("official" if src.get("trust") == "official" else "community"),
        "caution": flags, "compat": compat_for(kind), "install": install or {},
        "content": text[:MAX_CONTENT] if (redis and text) else None,
        "truncated": bool(redis and text and len(text) > MAX_CONTENT),
        "hash": sha(re.sub(r"\s+", " ", text.strip().lower())) if text else sha(url or name),
        "norm": slugify(name),
    }
    if meta: item["meta"] = meta
    if src.get("policy") in ("METADATA_ONLY", "LINK_ONLY"): item["policy"] = src["policy"]
    # original language: Arabic when Arabic letters make up a good part of the title and description
    sample = f"{title} {desc}"
    ar = len(re.findall(r"[\u0600-\u06FF]", sample))
    if ar >= 8 and ar >= 0.3 * len(re.findall(r"[A-Za-z\u0600-\u06FF]", sample)): item["lang"] = "ar"
    return item

def skill_install(repo, name):
    out = {"npx_skills": {"repo": repo, "skill": name}} if repo else {}
    return out

# ───────────── adapters ─────────────
def a_skill_md(src, base: Path):
    lr = LicenseResolver(base); items = []
    for f in sorted(base.rglob("SKILL.md")):
        rel = str(f.relative_to(base))
        if "/node_modules/" in rel: continue
        if src.get("skip_hidden_dirs") and any(p.startswith(".") for p in Path(rel).parts[:-1]): continue
        CTX["discovered"] += 1
        why = out_of_scope(src, rel)
        if why: excluded(why); continue
        md = f.read_text("utf-8", "ignore"); meta, body = frontmatter(md)
        name = meta.get("name") or f.parent.name
        desc = meta.get("description") or first_paragraph(body)
        if PLACEHOLDER.search(f"{name} {desc} {first_heading(body) or ''}"): excluded("untranslated placeholder"); continue
        if TEMPLATE_STUB.search(body[:4000]): excluded("unfilled template"); continue
        lic = lr.for_path(rel); upstream = None
        if lic["spdx"] == "Unknown" and meta.get("license"):
            lic = declared_license(meta["license"], rel)
        if src.get("item_source_field"):
            lic, upstream = item_source_license(meta.get("source", ""), lic)
        it = make_item(src, "skill", name, rel, md, desc, first_heading(body), lic,
                       install=skill_install(src.get("repo"), name), hint=f.parent.parent.name)
        if upstream: it["upstream"] = upstream
        items.append(it)
    return items

# translation stubs that only say "this file still needs translating"
PLACEHOLDER = re.compile(r"翻訳進行中|日本語翻訳が必要|翻译进行中|需要翻译|translation (?:in progress|needed|pending)|TODO:? translate", re.I)
# skill templates whose sections were never written ("write a paragraph here")
TEMPLATE_STUB = re.compile(r"اكتب هنا (?:فقرة|وصف)|^\s*\[?(?:Write|Describe) (?:a|your|the) [^\n]{0,40} here\.?\]?\s*$", re.M)
PERMISSIVE_SPDX = {"MIT", "Apache-2.0", "ISC", "BSD-2-Clause", "BSD-3-Clause", "0BSD", "CC0-1.0", "CC-BY-4.0", "Unlicense", "MIT-0"}
def declared_license(field: str, rel: str):
    """The Agent Skills `license:` field, used only when no LICENSE file covers the skill. A plain SPDX
    expression of permissive licenses counts; anything else ("Complete terms in LICENSE.txt", proprietary,
    copyleft, free text) is recorded as declared but the content is not copied."""
    f = field.strip().strip('"').strip("'")
    ids = [x.strip("() ") for x in re.split(r"\s+(?:AND|OR)\s+", f)] if f else []
    if ids and all(x in PERMISSIVE_SPDX for x in ids):
        return {"spdx": f, "redistributable": True, "file": f"{rel} (license field)"}
    if not f or re.search(r"LICEN[CS]E|terms|\bsee\b", f, re.I):   # points at a file that is not there: still unknown
        return {"spdx": "Unknown", "redistributable": False, "file": None, "declared": f[:80]}
    return {"spdx": "Declared: " + f[:60], "redistributable": False, "file": f"{rel} (license field)"}

def item_source_license(field: str, repo_lic):
    """Aggregator repos (e.g. agentic-awesome-skills) mark each skill's origin in a `source:` field.
    Original/community items follow the repo's content license (CC BY 4.0); items taken from another
    project are only copied when that field names a permissive license, else they are indexed as links."""
    f = field.strip().strip('"').strip("'")
    if re.search(r"\bMIT\b", f): return {"spdx": "MIT (upstream)", "redistributable": True, "file": None}, f
    if re.search(r"Apache", f, re.I): return {"spdx": "Apache-2.0 (upstream)", "redistributable": True, "file": None}, f
    if re.search(r"https?://|/", f) or (f and f.lower() not in ("self", "personal", "community", "original")):
        return {"spdx": "Upstream license", "redistributable": False, "file": None}, f
    return {"spdx": "CC-BY-4.0", "redistributable": True, "file": "LICENSE-CONTENT"}, None

def _md_items(src, base, pattern, kind, skip=lambda r: False):
    lr = LicenseResolver(base); items = []
    for f in sorted(base.glob(pattern)):
        rel = str(f.relative_to(base))
        if skip(rel) or f.name.lower() in ("readme.md",): continue
        CTX["discovered"] += 1
        why = out_of_scope(src, rel)
        if why: excluded(why); continue
        md = f.read_text("utf-8", "ignore"); meta, body = frontmatter(md)
        name = meta.get("name") or f.stem
        if PLACEHOLDER.search(f"{name} {meta.get('description') or ''} {first_heading(body) or ''}"): excluded("untranslated placeholder"); continue
        items.append(make_item(src, kind, name, rel, md, meta.get("description") or first_paragraph(body),
                               first_heading(body), lr.for_path(rel), install={"file": f.name}))
    return items

def a_claude_agents(src, base):
    return _md_items(src, base, "**/agents/*.md", "agent", skip=lambda r: "/.github/" in r or r.startswith("."))

def a_claude_commands(src, base):
    return _md_items(src, base, "**/commands/*.md", "command", skip=lambda r: r.startswith("."))

def a_claude_plugins(src, base):
    lr = LicenseResolver(base); items = []
    for f in sorted(base.rglob(".claude-plugin/plugin.json")):
        try: pj = json.loads(f.read_text())
        except Exception: continue
        rel = str(f.relative_to(base)); root = f.parent.parent
        CTX["discovered"] += 1
        rr = str(root.relative_to(base))
        why = out_of_scope(src, "plugin.json" if rr == "." else rr + "/plugin.json")
        if why: excluded(why); continue
        readme = next((p for p in root.glob("README*")), None)
        text = readme.read_text("utf-8", "ignore") if readme else json.dumps(pj, indent=2)
        name = pj.get("name") or root.name
        items.append(make_item(src, "plugin", name, str(root.relative_to(base)), text, pj.get("description", ""),
                               None, lr.for_path(rel), install={"claude_plugin": {"name": name, "marketplace": src["repo"]}}))
    return items

def a_copilot_files(src, base):
    lr = LicenseResolver(base); items = []
    for pat, kind in [("**/*.instructions.md", "instruction"), ("**/*.prompt.md", "prompt"), ("**/*.agent.md", "agent"), ("**/*.chatmode.md", "agent")]:
        for f in sorted(base.glob(pat)):
            rel = str(f.relative_to(base)); md = f.read_text("utf-8", "ignore"); meta, body = frontmatter(md)
            name = f.name.split(".")[0]
            it = make_item(src, kind, name, rel, md, meta.get("description") or first_paragraph(body), first_heading(body),
                           lr.for_path(rel), install={"copilot_file": f.name}, hint="copilot")
            it["compat"] = compat_for("copilot-" + kind)
            items.append(it)
    return items

def a_mcp_reference(src, base):
    lr = LicenseResolver(base); items = []
    for d in sorted((base / "src").glob("*")):
        readme = d / "README.md"
        if not readme.exists(): continue
        md = readme.read_text("utf-8", "ignore"); pkg = {}
        if (d / "package.json").exists():
            try: pkg = json.loads((d / "package.json").read_text())
            except Exception: pass
        npm = pkg.get("name")
        if not npm:
            m = re.search(r"(?:npx -y |uvx )(@?[a-z0-9@/_.-]+)", md); npm = m.group(1) if m else None
        rel = str(readme.relative_to(base))
        runner = "uvx" if (npm and not npm.startswith("@")) and "uvx" in md else "npx"
        items.append(make_item(src, "mcp", d.name, rel, md, pkg.get("description") or first_paragraph(md.split("\n", 1)[-1]),
                               f"{d.name.title()} MCP server", lr.for_path(rel),
                               install={"mcp": {"name": d.name, "command": runner, "args": (["-y", npm] if runner == "npx" else [npm]) if npm else []}}))
    return items

def a_mcp_registry(src, base):
    servers = []; status = "api"
    try:
        cursor = None
        for _ in range(60):
            url = "https://registry.modelcontextprotocol.io/v0/servers?limit=100" + (f"&cursor={cursor}" if cursor else "")
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "skilo-sync"}), timeout=30) as r:
                data = json.load(r)
            for s in data.get("servers", []):
                servers.append(s.get("server", s))
            cursor = (data.get("metadata") or {}).get("nextCursor") or (data.get("metadata") or {}).get("next_cursor")
            if not cursor: break
            time.sleep(0.3)
    except Exception as e:
        # keep the last good registry data (run() falls back to it) instead of the tiny repository seed
        raise RuntimeError(f"MCP Registry API unavailable ({type(e).__name__})")
    items = []; seen = set()
    for s in servers:
        name = s.get("name") or "";
        if not name or name in seen: continue
        seen.add(name)
        repo_url = (s.get("repository") or {}).get("url", "")
        pk = (s.get("packages") or [{}])[0]
        inst = {}
        if pk.get("registryType") == "npm" and pk.get("identifier"):
            inst = {"mcp": {"name": name.split("/")[-1], "command": "npx", "args": ["-y", pk["identifier"]]}}
        elif pk.get("registryType") == "pypi" and pk.get("identifier"):
            inst = {"mcp": {"name": name.split("/")[-1], "command": "uvx", "args": [pk["identifier"]]}}
        it = make_item(src, "mcp", name.split("/")[-1], name, "", s.get("description", ""), name, None, install=inst,
                       url=repo_url.removesuffix(".git") or f"https://registry.modelcontextprotocol.io/v0/servers?search={name}")
        it["license"] = {"spdx": "See repository", "redistributable": False, "file": None}
        it["meta"] = {"version": s.get("version"), "registry_name": name}
        items.append(it)
    return items, status

TABLE_ROW = re.compile(r"^\|\s*\[([^\]]+)\]\((https?://[^)\s]+)\)\s*\|\s*(.*)$")
LIST_LINE = re.compile(r"^\s*[-*]\s+\[([^\]]+)\]\((https?://[^)\s]+)\)\s*(?:[-–—:]\s*)?(.*)$")
def _link_list(src, base, kind, heading_filter=None):
    items = []; section = ""
    readme = next((p for p in [base / "README.md", base / "readme.md", base / "README"] if p.exists()), None)
    if not readme: return items
    for line in readme.read_text("utf-8", "ignore").splitlines():
        h = re.match(r"^#{2,4}\s+(.*)$", line)
        if h: section = re.sub(r"[^\w\s&/-]", "", re.sub(r"<[^>]*>", "", h.group(1))).strip(); continue
        m = LIST_LINE.match(line) or TABLE_ROW.match(line)
        if not m: continue
        name, url, desc = m.group(1).strip(), m.group(2), re.sub(r"<[^>]+>|!\[[^\]]*\]\([^)]*\)", "", m.group(3)).strip()
        desc = desc.split("|")[0].strip().strip("`").strip()
        if heading_filter and not heading_filter(section): continue
        if re.search(r"github\.com/[^/]+/?$|shields\.io|#", url) and "github.com" not in url[:20]: continue
        it = make_item(src, kind, name, f"README.md#{slugify(section)}-{slugify(name)}", "", desc, name, None,
                       url=url, hint=section)
        it["license"] = {"spdx": "See linked project", "redistributable": False, "file": None}
        it["listed_under"] = section
        items.append(it)
    return items

def a_link_list(src, base):
    return _link_list(src, base, "skill", heading_filter=lambda s: not re.search(r"contents|contribut|license|resources|related|tools|community|articles|learn", s, re.I))

def a_mcp_link_list(src, base):
    return _link_list(src, base, "mcp", heading_filter=lambda s: not re.search(r"contents|contribut|license|client|tutorial|community|framework|tips|what is|legend|star", s, re.I))

def a_prompts_csv(src, base):
    lr = LicenseResolver(base); items = []
    f = base / "prompts.csv"
    if not f.exists(): return items
    lic = lr.for_path("prompts.csv")
    for row in csv.DictReader(f.open(encoding="utf-8", errors="ignore")):
        act = (row.get("act") or "").strip(); prompt = (row.get("prompt") or "").strip()
        if not act or not prompt: continue
        it = make_item(src, "prompt", act, f"prompts.csv#{slugify(act)}", prompt, prompt[:220], act, lic,
                       url=f"https://prompts.chat/?q={urllib.request.quote(act)}", extra_tags=["developers"] if row.get("for_devs") == "TRUE" else [])
        it["meta"] = {"contributor": row.get("contributor")}
        items.append(it)
    return items

def a_fabric_patterns(src, base):
    lr = LicenseResolver(base); items = []
    for f in sorted(base.glob("**/patterns/*/system.md")):
        rel = str(f.relative_to(base)); md = f.read_text("utf-8", "ignore")
        name = f.parent.name
        purpose = re.search(r"#\s*IDENTITY and PURPOSE\s*\n+(.+?)(\n#|\Z)", md, re.S)
        desc = re.sub(r"\s+", " ", purpose.group(1)).strip()[:300] if purpose else first_paragraph(md)
        items.append(make_item(src, "prompt", name, rel, md, desc, name.replace("_", " ").title(), lr.for_path(rel),
                               install={"fabric": name}, hint="fabric pattern"))
    return items

def a_flowise_marketplace(src, base):
    lr = LicenseResolver(base); items = []
    for f in sorted((base / "packages/server/marketplaces").glob("*/*.json")):
        try: j = json.loads(f.read_text("utf-8", "ignore"))
        except Exception: continue
        rel = str(f.relative_to(base)); group = f.parent.name
        kind = "tool" if group == "tools" else "workflow"
        desc = j.get("description") or j.get("framework") or ""
        it = make_item(src, kind, f.stem, rel, json.dumps(j, indent=2, ensure_ascii=False), desc, f.stem, lr.for_path(rel),
                       install={"flowise": {"group": group}}, hint=f"flowise {group} workflow")
        it["platform"] = "Flowise"; it["compat"]["flowise"] = "native"
        items.append(it)
    return items

def a_crewai_examples(src, base):
    items = []
    files = git("ls-tree", "-d", "--name-only", "HEAD", "crews/", "flows/", cwd=base, check=False).split()
    for d in files:
        name = d.split("/")[-1]
        it = make_item(src, "workflow", name, d, "", f"CrewAI {d.split('/')[0][:-1]} example: {name.replace('_', ' ')}", name.replace("_", " ").title(),
                       None, url=f"https://github.com/{src['repo']}/tree/HEAD/{d}", hint="crewai workflow agents")
        it["license"] = {"spdx": "No license file", "redistributable": False, "file": None}
        it["platform"] = "CrewAI"; it["compat"]["crewai"] = "native"
        items.append(it)
    return items

def a_aitmpl_catalog(src, base):
    """The existing Skilo base catalog (components.json at the site root)."""
    f = ROOT / "components.json"
    if not f.exists(): return []
    data = json.loads(f.read_text()); items = []
    tmap = {"skills": "skill", "agents": "agent", "commands": "command", "mcps": "mcp", "settings": "setting", "hooks": "hook",
            "mods": "mod", "loops": "loop", "plugins": "plugin", "templates": "template"}
    for key, kind in tmap.items():
        for c in data.get(key, []) or []:
            path = (c.get("path") or c.get("name") or "").removesuffix(".md").removesuffix(".json")
            if not path: continue
            it = make_item(src, kind, c.get("name") or path.split("/")[-1], path, "", c.get("description", ""), None,
                           {"spdx": "MIT (repository)", "redistributable": True, "file": "LICENSE"},
                           extra_tags=[c.get("category", "")], hint=c.get("category", ""),
                           url=f"/component/{key}/{path}/" if key not in ("templates",) else f"https://github.com/{src['repo']}",
                           install={"cct": {"flag": kind, "path": path}} | (skill_install(src["repo"], c.get("name")) if kind == "skill" else {}))
            it["local_page"] = key != "templates"
            items.append(it)
    return items

def a_originals(src, base):
    """Skilo Originals: Abdulrahman's skills, agents and prompts (from the kit/ archives)."""
    items = []; kit = ROOT / "kit"
    lic = {"spdx": "Skilo Original", "redistributable": True, "file": None}
    for zname, pat, kind, hint in [("06-AI-Skills.zip", r"claude-code/\.claude/skills/([^/]+)/SKILL\.md$", "skill", "remotion motion video"),
                                   ("07-AI-Agents.zip", r"claude-code/\.claude/agents/([^/]+)\.md$", "agent", "remotion motion video"),
                                   ("08-Prompt-Library.zip", r"(pro-prompts)/([^/]+)\.md$", "prompt", "remotion motion video"),
                                   ("09-Arabic-Skills.zip", r"claude-code/\.claude/skills/([^/]+)/SKILL\.md$", "skill", "arabic")]:
        z = kit / zname
        if not z.exists(): continue
        zf = zipfile.ZipFile(z)
        for n in sorted(zf.namelist()):
            m = re.search(pat, n)
            if not m or n.endswith("README.md") or "CHECKPOINTS" in n or "MASTER-PROMPTS" in n: continue
            md = zf.read(n).decode("utf-8", "ignore")
            # neutral wording in his own files
            md = md.replace("CODE TO MOTION", "SKILO").replace("إعلان ورشة موشن بالكود", "إعلان منتج تقني")
            meta, body = frontmatter(md)
            slug = m.group(m.lastindex)
            name = meta.get("name") or slug
            it = make_item(src, kind, name, f"kit/{zname}#{slug}", md, meta.get("description") or first_paragraph(body),
                           first_heading(body), lic, url=(f"/mine/{kind}/{slug}/" if kind != "prompt" else f"/kit/{zname}"),
                           hint=hint)
            it["original"] = True; it["review"] = "skilo-original"
            if kind == "skill": it["install"] = {"file_path": f".claude/skills/{slug}/SKILL.md", "page": f"/mine/skill/{slug}/"}
            if kind == "agent": it["install"] = {"file_path": f".claude/agents/{slug}.md", "page": f"/mine/agent/{slug}/"}
            items.append(it)
    return items

# ───────────── generic adapters for the new (2026-12) sources ─────────────
MCP_CMD = [
    (re.compile(r"\bnpx\s+(?:-y\s+|--yes\s+)?(@?[a-z0-9][a-z0-9@/._-]*(?:@[a-z0-9.^~-]+)?)", re.I), "npx"),
    (re.compile(r"\buvx\s+(?:--from\s+\S+\s+)?([a-z0-9][a-z0-9._-]*(?:@[a-z0-9.^~-]+)?)", re.I), "uvx"),
]
def find_mcp_install(base: Path, md: str, name: str):
    """server.json (MCP Registry format) first, then the first npx/uvx line of the README."""
    sj = base / "server.json"
    if sj.exists():
        try:
            j = json.loads(sj.read_text("utf-8", "ignore"))
            for pk in j.get("packages") or []:
                if re.search(r"[<>{}$]", pk.get("identifier") or ""): continue
                if pk.get("registryType") == "npm" and pk.get("identifier"):
                    return {"mcp": {"name": name, "command": "npx", "args": ["-y", pk["identifier"]], "from": "server.json"}}
                if pk.get("registryType") == "pypi" and pk.get("identifier"):
                    return {"mcp": {"name": name, "command": "uvx", "args": [pk["identifier"]], "from": "server.json"}}
            for rm in j.get("remotes") or []:
                if rm.get("url", "").startswith("https://") and not re.search(r"[<>{}$]", rm["url"]):
                    return {"mcp": {"name": name, "url": rm["url"], "transport": rm.get("type") or "streamable-http", "from": "server.json"}}
        except Exception: pass
    code = "\n".join(re.findall(r"```[a-z]*\n(.*?)```", md, re.S))[:30000]
    # 1) a JSON client config in the README: "command": "npx", "args": [...]
    for m in re.finditer(r'"command"\s*:\s*"(npx|uvx)"\s*,\s*"args"\s*:\s*\[([^\]]*)\]', code):
        args = re.findall(r'"([^"]*)"', m.group(2))
        pkg = next((a for a in args if not a.startswith("-")), "")
        if any(x.startswith(("/", "./", "~", "../")) or "/absolute/" in x or "path/to" in x for x in args): continue
        if pkg and pkg == pkg.lower() and not re.search(r"[<>{}$]", " ".join(args)) and "inspector" not in pkg:
            return {"mcp": {"name": name, "command": m.group(1), "args": args[:8], "from": "README config"}}
    # 2) a command line: npx -y pkg [args…]
    for line in code.splitlines():
        m = re.match(r"^\s*(?:\$\s*)?(npx|uvx)\s+(.+?)\s*$", line)
        if not m: continue
        args = [a for a in re.split(r"\s+", re.split(r"\s(?:&&|\||;|#)\s?", m.group(2))[0]) if a]
        pkg = next((a for a in args if not a.startswith("-")), "")
        if not pkg or pkg != pkg.lower() or re.search(r"[<>{}$`'\"]", " ".join(args)) or pkg.startswith(("@modelcontextprotocol/inspector", "mcp-remote")): continue
        if any(x.startswith(("/", "./", "~", "../")) or "/absolute/" in x or "path/to" in x for x in args): continue
        if m.group(1) == "npx" and "-y" not in args: args = ["-y"] + args
        return {"mcp": {"name": name, "command": m.group(1), "args": args[:8], "from": "README command"}}
    # 3) a hosted endpoint
    m = next((x for x in re.finditer(r"https://([a-z0-9.-]+\.[a-z]{2,})(?:/[a-z0-9._-]+)*/(?:mcp|sse)\b", code + "\n" + md, re.I)
              if not re.match(r"(github\.com|raw\.githubusercontent\.com|kiro\.dev|cursor\.com|(insiders\.)?vscode\.dev|aka\.ms|docs\.|learn\.|www\.)", x.group(1))), None)
    if m:
        return {"mcp": {"name": name, "url": m.group(0), "transport": "sse" if m.group(0).endswith("/sse") else "streamable-http", "from": "README"}}
    return {}

MDX_NOISE = re.compile(r"^\s*(import\s.+from\s|export\s+(const|default)\b|<!--|<[A-Za-z/][^>]*>\s*$|\[!\[|!\[|\{/\*)", re.M)
def clean_doc(body: str):
    """Drops MDX imports/exports, badge and image lines, and HTML-only lines before the first paragraph is taken."""
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
    body = re.sub(r"^export const metadata\s*=\s*\{.*?\};?\s*$", "", body, flags=re.S | re.M)
    out = []
    for line in body.splitlines():
        if MDX_NOISE.match(line): continue
        line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)
        line = re.sub(r"<img[^>]*>", "", line)
        bare = re.sub(r"\[[^\]]*\]\([^)]*\)|<[^>]+>|[|｜·•\s]", "", line)
        if line.strip() and not bare: continue                      # badge rows, language switchers, link-only lines
        if re.match(r"^\s*_?\(click the image", line, re.I): continue
        out.append(line)
    return "\n".join(out)

def pretty_name(n: str):
    n = re.sub(r"^\d+[-_.\s]*", "", n)
    return re.sub(r"[-_]+", " ", n).strip().title() or n

def mdx_meta(text: str):
    m = re.search(r"export const metadata\s*=\s*\{(.*?)\}", text, re.S)
    if not m: return {}
    out = {}
    for k in ("title", "description"):
        mm = re.search(k + r"\s*:\s*([\"'])(.*?)\1", m.group(1), re.S)
        if mm: out[k] = mm.group(2)
    return out

def tidy_title(t: str):
    t = re.sub(r"\[\[[^\]]*\]\]", "", t)                      # doc-builder anchors [[intro]]
    t = re.sub(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]+", "", t)    # emoji (level dots, decorations)
    return re.sub(r"\s+", " ", t).strip()

def _nb_text(path: Path):
    """Title and first paragraph of a Jupyter notebook (markdown cells only; code is never run)."""
    try:
        j = json.loads(path.read_text("utf-8", "ignore"))
        md = "\n\n".join("".join(c.get("source", [])) for c in j.get("cells", [])[:6] if c.get("cell_type") == "markdown")
        return md
    except Exception:
        return ""

def a_docs(src, base):
    """Readme-per-folder examples, lessons and server folders, or single doc files, listed in the source's `docs` rules:
    {"glob": "examples/*/README.md", "kind": "example"} — the folder is the item. Kinds: example, tutorial, mcp, tool, template."""
    lr = LicenseResolver(base); items = []; seen = set()
    for rule in src.get("docs", []):
        kind = rule["kind"]
        if rule.get("only_repo") and rule["only_repo"] != src.get("repo"): continue
        for f in sorted(base.glob(rule["glob"])):
            if not f.is_file(): continue
            rel = str(f.relative_to(base))
            CTX["discovered"] += 1
            why = generic_skip(src, rel) if not rule.get("ignore_scope") else None
            if not why and rule.get("skip") and re.search(rule["skip"], rel): why = rule.get("skip_reason", "not a component (index or quiz page)")
            if why: excluded(why); continue
            unit_dir = f.name.lower().startswith("readme") or f.name in ("index.md", "index.ipynb", "index.mdx", "page.mdx", "page.md", "POWER.md")
            item_path = str(f.parent.relative_to(base)) if unit_dir else rel
            if item_path in seen: excluded("same folder already listed"); continue
            seen.add(item_path)
            text = _nb_text(f) if f.suffix == ".ipynb" else f.read_text("utf-8", "ignore")
            meta, body = frontmatter(text)
            meta = {**mdx_meta(body), **meta}
            clean = clean_doc(body)
            raw_name = f.parent.name if unit_dir else f.stem
            title = meta.get("title") or first_heading(clean) or pretty_name(raw_name)
            title = re.sub(r"<[^>]+>|!\[[^\]]*\]\([^)]*\)|\[([^\]]*)\]\([^)]*\)", r"\1", title)
            title = tidy_title(title)[:140] or pretty_name(raw_name)
            if re.search(r"\b(has moved|have moved|moved to)\b", title, re.I):
                excluded("moved page (points elsewhere)"); continue
            deprecated = bool(re.search(r"\b(is|are|been|now) deprecated\b|\bno longer (maintained|supported)\b", clean[:1500], re.I))
            desc = meta.get("description") or first_paragraph(re.sub(r"<[^>]+>", " ", clean))
            name = raw_name
            if item_path == ".": name = src["repo"].split("/")[-1]; item_path = name
            if len(re.sub(r"\s", "", body)) < 80 and not desc:
                excluded("empty or placeholder page"); continue
            lic = lr.for_path(rel)
            url = (f"https://github.com/{src['repo']}" if rel == f.name else f"https://github.com/{src['repo']}/tree/HEAD/{item_path}") if unit_dir \
                else f"https://github.com/{src['repo']}/blob/HEAD/{rel}"
            inst = find_mcp_install(f.parent, body, name) if kind == "mcp" else ({"repo_path": item_path} if kind in ("example", "template") else {})
            it = make_item(src, kind, name, item_path, text if f.suffix != ".ipynb" else "", desc, title, lic, url=url,
                           install=inst, hint=rule.get("hint", "") + " " + kind, extra_tags=rule.get("tags", []))
            if f.suffix == ".ipynb":
                it["content"] = None; it["format"] = "notebook"
                it["hash"] = sha(src["repo"] + rel)
            if rule.get("platform"): it["platform"] = rule["platform"]
            if rule.get("compat"): it["compat"] = dict(rule["compat"])
            if deprecated: it["deprecated"] = True; it["install"] = {}
            items.append(it)
    return items

def a_repo_card(src, base):
    """One entry for the repository itself (an MCP server, a library or a template), from its README.
    Frameworks and SDKs become a `tool` entry, never a skill or an agent."""
    card = src["card"]; kind = card.get("kind", "tool")
    readme = next((p for p in [base / "README.md", base / "readme.md", base / "README.MD", base / "README.rst"] if p.exists()), None)
    md = readme.read_text("utf-8", "ignore") if readme else ""
    meta, body = frontmatter(md)
    lic = LicenseResolver(base).for_path("README.md")
    name = card.get("name") or src["repo"].split("/")[-1]
    desc = card.get("description") or first_paragraph(re.sub(r"<[^>]+>", " ", clean_doc(body)))
    if len(desc) < 25 and (src.get("_repo_meta") or {}).get("description"):
        desc = src["_repo_meta"]["description"]          # GitHub's one-line repository description
    CTX["discovered"] += 1
    inst = find_mcp_install(base, body, slugify(name)) if kind == "mcp" else {}
    if card.get("install"): inst = card["install"]
    it = make_item(src, kind, name, name, md, desc, card.get("title") or name, lic,
                   url=f"https://github.com/{src['repo']}", install=inst, hint=card.get("hint", ""), extra_tags=card.get("tags", []))
    it["source"]["path"] = readme.name if readme else ""
    it["card"] = True
    if card.get("access"): it["access"] = card["access"]          # e.g. "Figma account (OAuth)", "API key", "paid plan"
    if card.get("platform"): it["platform"] = card["platform"]
    return [it]

_PUBLISHED = None
def published(sid):
    """Last good items of a source taken from the published hub (used when there is no cached state)."""
    global _PUBLISHED
    if _PUBLISHED is None:
        _PUBLISHED = {}
        for f in sorted((HUB / "items").glob("*.json")):
            try:
                for it in json.loads(f.read_text()).values():
                    it = dict(it); it.pop("shard", None); it.pop("also_in", None)
                    _PUBLISHED.setdefault(it["source"]["id"], []).append(it)
            except Exception: pass
    items = _PUBLISHED.get(sid)
    return {"commit": None, "items": items, "synced": None} if items else None

ADAPTERS = {k[2:]: v for k, v in globals().items() if k.startswith("a_")}

# ───────────── run ─────────────
def sparse_for(src):
    extra = []
    for rule in src.get("docs", []):
        extra.append("/" + rule["glob"])
        if rule["glob"].endswith("README.md"): extra.append("/" + rule["glob"].rsplit("/", 1)[0] + "/server.json")
    if src.get("card"): extra += ["/server.json"]
    return extra

def run_source(src, base):
    items = []; notes = []
    for a in src["adapters"]:
        if a == "reference": continue
        out = ADAPTERS[a](src, base)
        if isinstance(out, tuple): out, note = out; notes.append(note)
        items += out
    return items, notes

def run(only=None):
    reg = json.loads((SYNC / "sources.json").read_text())["sources"]
    reg = [{"id": "00", "name": "Skilo Originals", "repo": "mostafaabodee6-dev/code-to-motion", "website": "https://skilo.site/originals/",
            "trust": "skilo", "adapters": ["originals"], "enabled": True, "local": True, "publisher": "Skilo (Abdulrahman Mostafa)"}] + reg
    STATE.mkdir(parents=True, exist_ok=True); HUB.mkdir(exist_ok=True)
    old_report = {r["id"]: r for r in (json.loads((HUB / "sources.json").read_text()) if (HUB / "sources.json").exists() else [])}
    report = []; all_items = []
    for src in reg:
        if only and src["id"] not in only: continue
        rep = {k: src.get(k) for k in ("id", "name", "website", "repo", "repos", "trust", "note", "adapters", "enabled", "publisher",
                                         "group", "kind", "alias_of", "added", "classification", "policy")}
        rep["policy"] = rep.get("policy") or ("LINK_ONLY" if "reference" in src["adapters"] else "FULL_IMPORT")
        rep.update({"status": "ok", "errors": [], "excluded_reasons": {}})
        state_file = STATE / f"{src['id']}.json"
        prev = json.loads(state_file.read_text()) if state_file.exists() else published(src["id"])
        prev_rep = old_report.get(src["id"], {})
        if prev and not prev.get("commit") and prev_rep.get("commit"):
            # no local state (fresh CI runner): the published report knows the last synced commit
            prev = dict(prev, commit=prev_rep.get("commit"), adapter_version=prev_rep.get("adapter_version"))
        if not src["enabled"]:
            rep["status"] = "disabled"; report.append(rep); continue
        t0 = time.time()
        CTX["discovered"] = 0; CTX["excluded"] = {}
        try:
            subs_scope = {}
            if src.get("repos_from") == "community":
                src = dict(src, repos=[]); 
                for u in community_submissions():
                    m = re.match(r"^https://github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)(?:/(?:tree|blob)/[^/]+/(.+?))?/?$", u)
                    if not m or m.group(1) in src["repos"]: continue
                    src["repos"].append(m.group(1)); subs_scope[m.group(1)] = m.group(2)
                if not src["repos"]:
                    rep.update({"status": "empty", "indexed": 0, "note": src.get("note")}); report.append(rep); continue
            repos = src.get("repos") or ([src["repo"]] if src.get("repo") else [])
            commits = []; items = []; changed = False; notes = []
            dynamic = any(a in ("mcp_registry", "originals", "aitmpl_catalog") for a in src["adapters"])
            if src.get("local"):
                items, notes = run_source(src, ROOT); commits = ["local"]; changed = True
                rep["license"] = "Skilo Original"
            else:
                lic_names = []
                meta_first = repo_meta(src.get("repo"))
                for n, repo in enumerate(repos):
                    sub = dict(src, repo=repo, _repo_meta=meta_first if n == 0 else None)
                    if src.get("repos_from") == "community":   # each submitted repo: its own id space and only the submitted folder
                        sub["_id_prefix"] = slugify(repo) + "-"
                        if subs_scope.get(repo): sub["scope"] = {"include": ["^" + re.escape(subs_scope[repo].strip("/").removesuffix("/SKILL.md")) + "/"]}
                    base = fetch_repo(repo, src["id"] + ("" if n == 0 else f"-{n}"), sparse_for(src))
                    commit = git("rev-parse", "HEAD", cwd=base).strip(); commits.append(commit)
                    if n == 0: rep["commit_date"] = git("log", "-1", "--format=%cI", cwd=base).strip()
                    lic_root = next((p for p in [base / x for x in ("LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "COPYING")] if p.exists()), None)
                    lic_names.append(classify_license(lic_root.read_text("utf-8", "ignore"))[0] if lic_root else "No root license")
                    got, nt = run_source(sub, base); items += got; notes += nt
                rep["license"] = " + ".join(sorted(set(lic_names)))
                key = ",".join(commits)
                if prev and prev.get("commit") == key and prev.get("adapter_version") == ADAPTER_VERSION and not dynamic:
                    changed = False   # same upstream commit: the fresh result equals the cached one
                else:
                    changed = True
            rep["commit"] = ",".join(commits); rep["changed"] = changed; rep["adapter_version"] = ADAPTER_VERSION
            if notes: rep["api"] = notes[0]
            moved = prev_rep.get("repo") and prev_rep.get("repo") != src.get("repo")   # source re-pointed on purpose (e.g. 59 → 95)
            if prev and prev.get("items") and len(items) < 0.5 * len(prev["items"]) and not moved:
                raise RuntimeError(f"item count dropped from {len(prev['items'])} to {len(items)}; keeping last good data")
            for it in items:
                it["rev"] = (commits[0] or "")[:12]
            state_file.write_text(json.dumps({"commit": rep["commit"], "adapter_version": ADAPTER_VERSION, "synced": int(time.time()),
                                              "items": items, "discovered": CTX["discovered"], "excluded": CTX["excluded"]}, ensure_ascii=False))
            rep["last_success"] = int(time.time()); rep["failures"] = 0
            rep["discovered"] = CTX["discovered"] or len(items); rep["excluded_reasons"] = CTX["excluded"]
        except Exception as e:
            rep["status"] = "error"; rep["errors"].append(f"{type(e).__name__}: {str(e)[:300]}")
            items = prev["items"] if prev else []
            rep["last_success"] = prev.get("synced") if prev else prev_rep.get("last_success")
            rep["failures"] = (prev_rep.get("failures") or 0) + 1
            rep["discovered"] = (prev or {}).get("discovered") or prev_rep.get("discovered") or len(items)
            rep["excluded_reasons"] = (prev or {}).get("excluded") or prev_rep.get("excluded_reasons") or {}
            log("source", src["id"], "failed:", e)
        meta = locals().get("meta_first") if not src.get("local") else None
        rep["repo_meta"] = meta or prev_rep.get("repo_meta")
        meta_first = None
        rep["synced"] = int(time.time()); rep["seconds"] = round(time.time() - t0, 1)
        for it in items: it["_src_order"] = len(report)
        rep["found"] = len(items)
        all_items += items; report.append(rep)
    return report, all_items

TRUST_ORDER = {"00": 0, "01": 1, "02": 2, "08": 3, "06": 4, "05": 5, "10": 6, "04": 7, "21": 8, "22": 9, "23": 10}
def dedupe(items):
    """Same content hash, or same type + normalized name + same upstream repo path → one primary, others listed."""
    by_key = {}; primary = []
    def rank(it): return (TRUST_ORDER.get(it["source"]["id"], 50), 0 if it.get("content") else 1, it["source"]["id"])
    for it in sorted(items, key=rank):
        keys = [("h", it["type"], it["hash"])]
        if it["source"].get("url", "").startswith("http"): keys.append(("u", it["source"]["url"].rstrip("/").lower()))
        hit = next((by_key[k] for k in keys if k in by_key), None)
        if hit:
            hit.setdefault("also_in", []).append({"source": it["source"]["id"], "name": it["source"]["name"], "url": it["source"]["url"]})
            it["_dup"] = hit["id"]; continue
        for k in keys: by_key[k] = it
        primary.append(it)
    ids = {}
    for it in primary:  # unique ids
        base = it["id"]; n = ids.get(base, 0); ids[base] = n + 1
        if n: it["id"] = f"{base}-{n+1}"
    return primary

SUPABASE = "https://jymqwpfiecacwzpkjmjc.supabase.co"
SUPABASE_KEY = "sb_publishable_O88OJ8myJEClZWvWmV_R2Q_XrDRrn-S"  # public by design; RLS lets anyone read decisions only

def review_decisions():
    """Decisions made in admin.html (Supabase table ctm_hub_decisions). Falls back to the last copy."""
    cache = SYNC / "decisions.json"
    for cols in ("item_id,action,category,tags,compat,license_checked,note,updated_at", "item_id,action,category,note,updated_at"):
        try:
            req = urllib.request.Request(f"{SUPABASE}/rest/v1/ctm_hub_decisions?select={cols}",
                                         headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}", "User-Agent": "skilo-sync"})
            with urllib.request.urlopen(req, timeout=20) as r: rows = json.load(r)
            data = {x["item_id"]: x for x in rows}
            cache.write_text(json.dumps(data, ensure_ascii=False, indent=0))
            return data
        except urllib.error.HTTPError as e:
            if e.code == 400: continue          # older table without the v2 columns
            log("decisions: using cached copy", e.code); break
        except Exception as e:
            log("decisions: using cached copy", type(e).__name__); break
    return json.loads(cache.read_text()) if cache.exists() else {}

def needs_review(i):
    return not i.get("reviewed") and (not i.get("category") or i["review"] == "requires-caution" or i["license"]["spdx"] == "Unknown")

def review_priority(i):
    """Order of the admin review queue: 0 risky content, 1 unknown license from an official source,
    2 unknown license elsewhere, 3 only missing a category. Nothing here is approved automatically."""
    if i.get("caution"): return 0
    if i["license"]["spdx"] == "Unknown": return 1 if i["review"] == "official" else 2
    return 3

def indexable(i):
    """An item page Google may index: no caution flags, not a copy of a page that already exists on the site,
    and enough text of its own (the copied content, or a real description)."""
    if i.get("caution") or i.get("blocked") or i.get("local_page") or i.get("original") or i.get("deprecated"): return False
    # Without an Arabic description the page is only a copy of text that already lives on GitHub (and on many other
    # catalogs), which is what Search Console reported as "Crawled - currently not indexed". Those pages stay reachable
    # with noindex, follow and out of the sitemap; each one joins the index once it gets an Arabic description.
    if not (i.get("ar") or "").strip(): return False
    if i.get("policy") in ("METADATA_ONLY", "LINK_ONLY") and not i.get("content"): return False   # discovery entries stay out of the index
    c = (i.get("content") or "").strip()
    # real text of its own: at least 400 characters and not a bare JSON manifest (plugin.json and the like)
    if c and len(c) >= 400 and not c.startswith(("{", "[")): return True
    # no (or too little) copied text: only a strong, well-described entry gets an indexable page; the rest stay reachable
    # (links, search, sitemap-free) with noindex, so thin description-only pages do not dilute the site in search
    return i.get("q", 0) >= 60 and len(i.get("description") or "") >= 120

def mark_copies(primary):
    """Near-copies among indexable items: the same skill mirrored in several folders or sources (same type, title and
    description, 90%+ the same text). dedupe() only catches exact copies; these near-copies made Google pick its own
    canonical ("Duplicate, Google chose different canonical than user"). One page is kept; the others get
    canon=<kept id> (rel=canonical to it, out of the sitemap, no noindex). Returns the number of pages marked."""
    import difflib
    norm = lambda s: re.sub(r"\s+", " ", s or "").strip().lower()
    body = lambda c: norm(re.sub(r"^---\n[\s\S]*?\n---\n", "", c or ""))[:6000]
    groups = {}
    for i in primary:
        i.pop("canon", None)
        if i.get("static"): groups.setdefault((i["type"], norm(i["title"] or i["name"]), norm(i.get("description"))), []).append(i)
    marked = 0
    for grp in groups.values():
        if len(grp) < 2: continue
        grp.sort(key=lambda i: (TRUST_ORDER.get(i["source"]["id"], 50), -i.get("q", 0), -len(i.get("content") or ""), i["id"]))
        keep = grp[0]; kb = body(keep.get("content"))
        for o in grp[1:]:
            ob = body(o.get("content"))
            if kb and ob and difflib.SequenceMatcher(None, kb, ob, autojunk=False).ratio() >= 0.9:
                o["canon"] = keep["id"]; o["static"] = False; marked += 1
    return marked

SITE = "https://skilo.site"
def write_sitemaps(primary, report):
    """sitemap.xml (index) → sitemap-pages.xml (built by Astro) + sitemaps/items-N.xml (≤ 10,000 URLs each)."""
    from xml.sax.saxutils import escape
    dates = {r["id"]: (r.get("commit_date") or "")[:10] for r in report}
    urls = sorted((i["id"], i.get("updated") or dates.get(i["source"]["id"]) or "") for i in primary if i.get("static"))
    out = ROOT / "sitemaps"; out.mkdir(exist_ok=True)
    for old in out.glob("items-*.xml"): old.unlink()
    per = 10000; files = []
    for n in range(0, len(urls), per):
        part = urls[n:n + per]; name = f"items-{n // per + 1}.xml"
        body = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
        for iid, d in part:
            body.append(f"<url><loc>{SITE}/i/{escape(iid)}/</loc>" + (f"<lastmod>{d}</lastmod>" if d else "") + "</url>")
        body.append("</urlset>")
        (out / name).write_text("\n".join(body) + "\n"); files.append(name)
    today = time.strftime("%Y-%m-%d", time.gmtime())
    idx = ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
           f"<sitemap><loc>{SITE}/sitemap-pages.xml</loc></sitemap>",
           f"<sitemap><loc>{SITE}/sitemaps/sources.xml</loc><lastmod>{today}</lastmod></sitemap>"]
    idx += [f"<sitemap><loc>{SITE}/sitemaps/{f}</loc><lastmod>{today}</lastmod></sitemap>" for f in files]
    idx.append("</sitemapindex>")
    (ROOT / "sitemap.xml").write_text("\n".join(idx) + "\n")
    src = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for r in report:
        if r.get("status") in ("ok", "error") and r.get("indexed"):
            src.append(f"<url><loc>{SITE}/sources/{r['id']}/</loc></url>")
    src.append("</urlset>")
    (out / "sources.xml").write_text("\n".join(src) + "\n")

def write(report, items, only_partial=False):
    primary = dedupe(items)
    # trust signals from GitHub (fetched with the source): repository stars and last push, shown on item pages
    rmeta = {r["id"]: r.get("repo_meta") for r in report if r.get("repo_meta")}
    for it in primary:
        m = rmeta.get(it["source"]["id"])
        if m and m.get("full_name", "").lower() == (it["source"].get("repo") or "").lower():
            it["source"]["stars"] = m.get("stars"); it["source"]["pushed"] = (m.get("pushed_at") or "")[:10] or None
            it["source"]["archived"] = bool(m.get("archived"))
    # translated copies (docs/ja-jp/…, docs/zh-cn/…) carry no English words to categorize: they take the
    # category of the item with the same name in the same source
    known = {}
    for it in primary:
        if it.get("category"): known.setdefault((it["source"]["id"], slugify(it["name"])), it["category"])
    for it in primary:
        if not it.get("category"):
            c = known.get((it["source"]["id"], slugify(it["name"])))
            if c: it["category"] = c
    # translated copies (docs/ja-JP/…, docs/zh-CN/…) are the same resource: they become links on the original
    # item instead of separate entries, so they are not counted twice
    LOC = re.compile(r"(^|/)(docs|i18n|translations?|locales?)/([a-z]{2}(?:-[a-z]{2,4})?)/", re.I)
    base_of = {(it["source"]["id"], it["type"], slugify(it["name"])): it for it in primary if not LOC.search(it["source"].get("path") or "")}
    keep = []
    for it in primary:
        m = LOC.search(it["source"].get("path") or "")
        orig = base_of.get((it["source"]["id"], it["type"], slugify(it["name"]))) if m else None
        if orig is not None and orig is not it:
            orig.setdefault("translations", []).append({"lang": m.group(3), "url": it["source"]["url"]})
            CTX_TRANSLATIONS[it["source"]["id"]] = CTX_TRANSLATIONS.get(it["source"]["id"], 0) + 1
            continue
        keep.append(it)
    primary = keep
    DEC = review_decisions()
    hidden = 0; rejected = 0
    for it in primary:
        d = DEC.get(it["id"])
        if not d: continue
        act = d.get("action")
        if act == "hide": it["_hide"] = True; hidden += 1; continue
        if act == "reject": it["_hide"] = True; rejected += 1; continue
        if act == "pending": continue          # sent back to review: nothing applied
        if d.get("category") in CATEGORY_IDS: it["category"] = d["category"]
        if isinstance(d.get("tags"), list): it["tags"] = [slugify(t) for t in d["tags"] if slugify(t)][:12]
        if isinstance(d.get("compat"), dict):
            for tid, st in d["compat"].items():
                if st in ("native", "compatible", "adapt", "experimental", "unsupported", "unknown"): it["compat"][tid] = st
        if d.get("license_checked"): it["license"] = dict(it["license"], checked=True)
        if d.get("note"): it["review_note"] = str(d["note"])[:300]
        if act in ("approve", "category"): it["reviewed"] = True
    primary = [i for i in primary if not i.get("_hide")]
    dup_count = {}
    for it in items:
        if "_dup" in it: dup_count[it["source"]["id"]] = dup_count.get(it["source"]["id"], 0) + 1
    # per-source numbers
    by_src = {}
    for it in primary: by_src.setdefault(it["source"]["id"], []).append(it)
    for rep in report:
        mine = by_src.get(rep["id"], [])
        rep["indexed"] = len(mine)
        rep["imported_with_content"] = sum(1 for i in mine if i.get("content"))
        rep["link_only"] = sum(1 for i in mine if not i.get("content"))
        rep["translations_folded"] = CTX_TRANSLATIONS.get(rep["id"], 0)
        rep["duplicates"] = dup_count.get(rep["id"], 0)
        rep["by_type"] = {}
        for i in mine: rep["by_type"][i["type"]] = rep["by_type"].get(i["type"], 0) + 1
        rep["licenses"] = {}
        for i in mine: rep["licenses"][i["license"]["spdx"]] = rep["licenses"].get(i["license"]["spdx"], 0) + 1
        rep["needs_review"] = sum(1 for i in mine if needs_review(i))
        rep["reviewed"] = sum(1 for i in mine if i.get("reviewed"))
        rep["excluded"] = sum((rep.get("excluded_reasons") or {}).values())
        rep["eligible"] = rep["indexed"] + rep["duplicates"]
        rep["indexable_pages"] = sum(1 for i in mine if indexable(i))
        tools = {}
        for i in mine:
            for k, v in i["compat"].items():
                if v in ("native", "compatible"): tools[k] = tools.get(k, 0) + 1
        rep["platforms"] = tools
        if rep["status"] == "ok" and not mine and rep["id"] != "00" and "reference" not in (rep.get("adapters") or []):
            rep["status"] = "duplicate" if rep["duplicates"] else "empty"
            if rep["duplicates"]: rep["note"] = (rep.get("note") or "") + " Its only entry is already listed from another source (kept once, both sources recorded)."
    # outputs
    items_dir = HUB / "items"; items_dir.mkdir(parents=True, exist_ok=True)
    shards = {}
    # hand-written Arabic descriptions (sync/ar-descriptions.json, keyed by item id)
    ar_path = SYNC / "ar-descriptions.json"
    AR = json.loads(ar_path.read_text()) if ar_path.exists() else {}
    for it in primary:
        if AR.get(it["id"]): it["ar"] = AR[it["id"]]
    # full Arabic translations (sync/translations/<id>.ar.md): shown next to the original, never installed in its
    # place. Only for licenses that allow changed copies; marked outdated when the original text changed since.
    tdir = SYNC / "translations"; tidx = json.loads((tdir / "index.json").read_text()) if (tdir / "index.json").exists() else {}
    conv = (tdir / "_conventions.ar.md").read_text() if (tdir / "_conventions.ar.md").exists() else ""
    DERIV = re.compile(r"^(Skilo Original|MIT|Apache-2\.0|BSD-[23]-Clause|ISC|CC-BY-4\.0|CC-BY-SA-4\.0|CC0-1\.0|Unlicense|0BSD|MPL-2\.0)$")
    for it in primary:
        f = tdir / f"{it['id']}.ar.md"
        if not f.exists() or not it.get("content") or not DERIV.match(it["license"]["spdx"]): continue
        body = f.read_text()
        if conv and "## Project conventions" in it["content"]: body = body.rstrip() + "\n\n" + conv
        meta = tidx.get(it["id"], {})
        it["content_ar"] = body
        it["translation"] = {"by": meta.get("by", "Skilo"), "date": meta.get("translated"), "reviewed": bool(meta.get("reviewed")),
                             "outdated": meta.get("source_sha12") != hashlib.sha256(it["content"].encode()).hexdigest()[:12]}
    (HUB / "translated.json").write_text(json.dumps([{"id": i["id"], "n": i["title"] or i["name"], "y": i["type"], "d": i["description"][:160],
        "a": i.get("ar") or 0, "s": i["source"]["name"], "l": i["license"]["spdx"]} for i in primary if i.get("content_ar")], ensure_ascii=False))
    # per-item dates as seen by Skilo (sync/dates.json): first day the item appeared in Skilo, and the last
    # day its title, description, content or license changed. These are Skilo's own observations, not
    # upstream commit dates. Rows: id -> [first_seen "YYYY-MM-DD", changed "YYYY-MM-DD", fingerprint]
    dates_path = SYNC / "dates.json"
    DATES = json.loads(dates_path.read_text()) if dates_path.exists() else {}
    PREV_DATES = set(DATES)
    today = time.strftime("%Y-%m-%d", time.gmtime())
    for it in primary:
        fp = sha("\x1f".join([it.get("title") or "", it.get("description") or "", it.get("content") or "", it["license"]["spdx"]]))[:12]
        row = DATES.get(it["id"])
        if not row: row = [today, today, fp]
        elif row[2] != fp: row = [row[0], today, fp]
        DATES[it["id"]] = row
        it["first_seen"], it["updated"] = row[0], row[1]
    if not only_partial:
        DATES = {k: v for k, v in DATES.items() if k in {i["id"] for i in primary}}
    dates_path.write_text(json.dumps(dict(sorted(DATES.items())), separators=(",", ":")))
    # security scan and quality score
    desc_count = {}
    for it in primary: desc_count[(it.get("description") or "").strip().lower()] = desc_count.get((it.get("description") or "").strip().lower(), 0) + 1
    for it in primary:
        if it.get("blocked") and not it.get("content") and it.get("scan"):
            continue   # blocked earlier: the text is not kept, so the earlier result stands until the source changes
        it["scan"] = security_scan(it)
        if it["scan"]["s"] == "blocked":   # isolate: no copied text, no install command, not indexed
            it["content"] = None; it["install"] = {}; it["blocked"] = True
            it["review"] = "requires-caution"
    for it in primary:
        it["q"] = quality_score(it, desc_count.get((it.get("description") or "").strip().lower(), 0) > 1)
    # topic pages (sync/topics.json → hub/topics.json, see sync/topics_build.py); each item page links the topics it is in
    from topics_build import build_topics, assign_topics
    def tcard(i): return {"id": i["id"], "n": i["title"] or i["name"], "y": i["type"], "d": i["description"][:180], "a": i.get("ar") or 0,
                          "s": i["source"]["name"], "l": i["license"]["spdx"], "c": i.get("category"), "o": 1 if i.get("original") else 0}
    topic_defs = json.loads((SYNC / "topics.json").read_text())
    tp = build_topics(primary, tcard, topic_defs, COMPAT["tools"])
    (HUB / "topics.json").write_text(json.dumps({"date": today, "topics": tp}, ensure_ascii=False, separators=(",", ":")))
    assign_topics(primary, topic_defs, tp)
    # "Similar items" on each page: same type and category, sharing tags or title words, best quality first, at most
    # 2 from the same source. Only listed (not blocked, not weak) items are suggested.
    STOPW = {"the", "and", "for", "with", "skill", "agent", "mcp", "server", "tool", "a", "an", "of", "to", "in", "md"}
    def keys(i):
        ws = {w for w in re.findall(r"[a-z0-9]{3,}", ((i["title"] or i["name"]) + " " + i["name"]).lower()) if w not in STOPW}
        return ws | {"#" + t.lower() for t in (i.get("tags") or [])[:12]}
    pool = [i for i in primary if not i.get("blocked") and i.get("q", 0) >= 40]
    by_key = {}
    for i in pool:
        for k in keys(i): by_key.setdefault((i["type"], i.get("category"), k), []).append(i)
    byid = {o["id"]: o for o in pool}
    for it in primary:
        score = {}
        for k in keys(it):
            lst = by_key.get((it["type"], it.get("category"), k), [])
            if len(lst) > 150: continue          # too common to mean anything
            for o in lst:
                if o["id"] != it["id"]: score[o["id"]] = score.get(o["id"], 0) + (2 if k.startswith("#") else 3)
        ranked = sorted(score, key=lambda x: (-score[x], -byid[x].get("q", 0), x))
        rel, per, seen = [], {}, set()
        for oid in ranked:
            o = byid[oid]
            if score[oid] < 3 or per.get(o["source"]["id"], 0) >= 2: continue
            on = (o["title"] or o["name"]).lower()
            if on == (it["title"] or it["name"]).lower() or "deprecated" in on or on in seen: continue
            seen.add(on)
            per[o["source"]["id"]] = per.get(o["source"]["id"], 0) + 1
            rel.append({"id": o["id"], "n": o["title"] or o["name"], "y": o["type"], "d": re.sub(r"\s+", " ", o.get("description") or "")[:120]})
            if len(rel) == 6: break
        it["related"] = rel
    for it in primary:
        it.pop("_src_order", None); it.pop("norm", None)
        # every item has a page at /i/<id>/ (rendered by the Worker from its shard); `static` now means
        # "indexable": listed in the sitemap and without noindex
        it["static"] = indexable(it)
        it["shard"] = shard_of(it["id"])
        shards.setdefault(it["shard"], []).append(it)
    log(f"near-copies pointed at their kept page: {mark_copies(primary)}")
    for old in items_dir.glob("*.json"):
        if not re.match(r"^\d{4}\.json$", old.name) or int(old.stem) >= SHARDS: old.unlink()
    for n in range(SHARDS):
        p = items_dir / f"{n:04d}.json"
        body = json.dumps({x["id"]: x for x in sorted(shards.get(n, []), key=lambda x: x["id"])}, ensure_ascii=False, separators=(",", ":"))
        if not p.exists() or p.read_text() != body: p.write_text(body)
    types = sorted({i["type"] for i in primary})
    # one compact search file (columns + lookup tables) instead of one big index per type
    for old in HUB.glob("index-*.json"): old.unlink()
    T = {"t": types, "c": CATEGORY_IDS, "s": sorted({i["source"]["id"] for i in primary}),
         "l": sorted({i["license"]["spdx"] for i in primary}), "r": ["official", "skilo-original", "community", "requires-caution"],
         "x": [t["id"] for t in COMPAT["tools"]]}
    ix = {k: {v: n for n, v in enumerate(vals)} for k, vals in T.items()}
    def order(i): return (0 if i.get("original") else 1, -i.get("q", 0), (i["title"] or i["name"]).lower())
    rows = []
    for i in sorted([x for x in primary if not x.get("blocked")], key=order):
        mask = 0
        for k, v in i["compat"].items():
            if v in ("native", "compatible") and k in ix["x"]: mask |= 1 << ix["x"][k]
        title = i["title"] or i["name"]
        flags = (1 if i.get("original") else 0) | (2 if i.get("content") else 0) | (4 if i.get("static") else 0) \
            | (8 if i.get("reviewed") else 0) | (16 if i.get("deprecated") else 0) | (32 if i.get("lang") == "ar" else 0) \
            | (64 if i.get("q", 0) < 40 else 0) | (128 if (i.get("scan") or {}).get("s") == "clean" else 0)
        u = i["source"]["url"] if (i.get("local_page") or i.get("original")) else 0
        rows.append([i["id"], title, i["name"] if slugify(i["name"]) != slugify(title) else 0, i["description"][:120],
                     ix["t"][i["type"]], ix["c"].get(i["category"], -1), ix["s"][i["source"]["id"]], ix["l"][i["license"]["spdx"]],
                     ix["r"][i["review"]], mask, i["shard"], flags, u, i.get("ar") or 0, epoch_day(i["first_seen"]), epoch_day(i["updated"]), i.get("q", 0)])
    for old in HUB.glob("search*.json"): old.unlink()
    for ti, t in enumerate(types):
        part = [r for r in rows if r[4] == ti]
        (HUB / f"search-{t}.json").write_text(json.dumps({"v": 1, **T, "rows": part}, ensure_ascii=False, separators=(",", ":")))
    # Skilo MCP server data: compact cards (same shard as the item) and a word index, so the Worker never
    # parses the big search files (the free plan allows 10 ms of CPU per request)
    mcp_dir = HUB / "mcp"; (mcp_dir / "c").mkdir(parents=True, exist_ok=True); (mcp_dir / "t").mkdir(parents=True, exist_ok=True)
    cards = {}; tindex = {}
    for i in sorted([x for x in primary if not x.get("blocked")], key=lambda x: -x.get("q", 0)):
        cards.setdefault(i["shard"], {})[i["id"]] = {
            "t": i["title"] or i["name"], "y": i["type"], "d": i["description"][:200], "a": (i.get("ar") or "")[:200], "c": i.get("category"),
            "s": i["source"]["name"], "l": i["license"]["spdx"], "r": i["review"], "q": i.get("q", 0), "k": (i.get("scan") or {}).get("s"),
            "x": sorted(k for k, v in i["compat"].items() if v in ("native", "compatible")), "f": 1 if i.get("content") else 0,
            "lang": i.get("lang") or "en"}
        for tier, ws in enumerate(terms_of(i)):
            for w in ws: tindex.setdefault(w, ([], [], []))[tier].append(i["id"])
    for n in range(SHARDS):
        (mcp_dir / "c" / f"{n:04d}.json").write_text(json.dumps(cards.get(n, {}), ensure_ascii=False, separators=(",", ":")))
    tsh = {}
    for w, (a, b, c) in tindex.items(): tsh.setdefault(fnv32(w) % TERM_SHARDS, {})[w] = (a + b + c)[:300]
    for n in range(TERM_SHARDS):
        (mcp_dir / "t" / f"{n:03d}.json").write_text(json.dumps(tsh.get(n, {}), ensure_ascii=False, separators=(",", ":")))
    (mcp_dir / "index.json").write_text(json.dumps({
        "v": 1, "term_shards": TERM_SHARDS, "card_shards": SHARDS, "scan_version": SCAN_VERSION,
        "types": {t: sum(1 for i in primary if i["type"] == t and not i.get("blocked")) for t in types},
        "categories": [{"id": c, "count": sum(1 for i in primary if i.get("category") == c)} for c in CATEGORY_IDS],
        "tools": [{"id": t["id"], "name": t["name"], "skills_dir": t.get("skills_dir"), "docs": t.get("docs")} for t in COMPAT["tools"]],
        "statuses": COMPAT["statuses"]}, ensure_ascii=False, separators=(",", ":")))
    # Best of Skilo: up to 20 items per tool (and per tool × category) picked by fixed, published criteria
    def best_ok(i, tool):
        return (i["type"] in ("skill", "agent", "command", "plugin", "mcp", "prompt", "power") and not i.get("blocked")
                and (i.get("scan") or {}).get("s") == "clean" and i.get("content") and i["license"].get("redistributable")
                and i["compat"].get(tool) in ("native", "compatible") and i.get("q", 0) >= 80 and not i.get("deprecated")
                and (i["review"] == "official" or i.get("original") or i.get("reviewed")))
    TIER1 = re.compile(r"\b(anthropic|openai|google|microsoft|vercel|github|cloudflare|figma|stripe|supabase|aws|adobe|canva|notion|atlassian|sentry|docker|hugging ?face|elastic|mongodb|hashicorp|cursor|jetbrains|expo|remotion|netlify|grafana)\b", re.I)
    TYPE_W = {"skill": 12, "plugin": 9, "mcp": 9, "power": 8, "agent": 6, "command": 4, "prompt": 3}
    hand = {pid for g in json.loads((SYNC / "goals.json").read_text()) for sl in g["slots"] for pid in sl["pin"]}   # hand-picked goal items
    def best_score(i, tool=None):
        sc = i.get("q", 0) + TYPE_W.get(i["type"], 0) + (20 if i["id"] in hand else 0) + (15 if TIER1.search(i["source"]["name"]) else 0)
        sc += 5 if i.get("ar") else 0
        sc += 5 if 60 <= len(i["description"]) <= 300 else 0
        if tool and i["compat"].get(tool) == "native": sc += 6
        if tool and tool.split("-")[0] in (i["source"]["name"] + " " + " ".join(i.get("tags") or [])).lower(): sc += 25
        if re.match(r"^[^A-Za-z\u0600-\u06ff]", i["title"] or i["name"]): sc -= 10      # file-name style titles (".editorconfig", "/cmd")
        return sc
    def best_rank(i, tool=None): return (-best_score(i, tool), (i["title"] or i["name"]).lower())
    def card(i): return {"id": i["id"], "n": i["title"] or i["name"], "y": i["type"], "d": i["description"][:180], "a": i.get("ar") or 0,
                         "s": i["source"]["name"], "l": i["license"]["spdx"], "c": i.get("category"), "o": 1 if i.get("original") else 0}
    review = json.loads((SYNC / "best-review.json").read_text())   # editorial exclusions (sync/best-review.json)
    rx_all = set(review.get("exclude") or [])
    def pick(pool, n=20, per_src=3, cat=None):
        seen_src = {}; top = []; titles = set()
        skip = rx_all | set((review.get("exclude_from_category") or {}).get(cat or "", []))
        for i in pool:                       # at most 3 per source so one publisher does not fill the list
            if i["id"] in skip or re.match(r"(?i)deprecated\b", i["title"] or ""): continue
            tkey = re.sub(r"[^a-z0-9\u0600-\u06ff]+", "", (i["title"] or i["name"]).lower())
            if tkey in titles: continue      # the same skill published by two sources is listed once
            if seen_src.get(i["source"]["id"], 0) >= per_src: continue
            titles.add(tkey)
            seen_src[i["source"]["id"]] = seen_src.get(i["source"]["id"], 0) + 1; top.append(i)
            if len(top) == n: break
        return top
    best = {"criteria_v": 2, "date": today, "reviewed": review.get("reviewed"), "all": [], "cats": {}, "tools": {}}
    generic = sorted([i for i in primary if best_ok(i, "claude-code") or best_ok(i, "cursor")], key=best_rank)
    best["all"] = [card(i) for i in pick(generic)]
    CAT_RX = {cid: re.compile(pat) for cid, _en, _ar, pat in CATEGORIES}
    def in_cat(i, c):   # Best of category lists: the category must show in the item's own title or name, not only in its description
        return i.get("category") == c and bool(CAT_RX[c].search(((i["title"] or "") + " " + i["name"]).lower()))
    gen_cat = {}
    for c in CATEGORY_IDS:
        cp = pick([i for i in generic if in_cat(i, c)], cat=c)
        if len(cp) >= 8: best["cats"][c] = [card(i) for i in cp]; gen_cat[c] = {i["id"] for i in cp}
    for t in COMPAT["tools"]:
        pool = sorted([i for i in primary if best_ok(i, t["id"])], key=lambda i: best_rank(i, t["id"]))
        if len(pool) < 10: continue
        cats = {}
        for c in CATEGORY_IDS:   # a tool × category page only when its list really differs from the general one
            cp = pick([i for i in pool if in_cat(i, c)], cat=c)
            if len(cp) >= 8 and len({i["id"] for i in cp} & gen_cat.get(c, set())) <= len(cp) // 2: cats[c] = [card(i) for i in cp]
        best["tools"][t["id"]] = {"name": t["name"], "eligible": len(pool), "skills_dir": t.get("skills_dir"), "top": [card(i) for i in pick(pool)], "cats": cats}
    (HUB / "best.json").write_text(json.dumps(best, ensure_ascii=False, separators=(",", ":")))
    # What's new: items Skilo saw for the first time (or saw change) per ISO week, and removals
    import datetime
    def week(d): y, w, _ = datetime.date.fromisoformat(d).isocalendar(); return f"{y}-W{w:02d}"
    removed_path = SYNC / "removed.json"
    REMOVED = json.loads(removed_path.read_text()) if removed_path.exists() else {}
    if not only_partial:
        live = {i["id"] for i in primary}
        for k in list(PREV_DATES):
            if k not in live and k not in REMOVED: REMOVED[k] = today
        removed_path.write_text(json.dumps(REMOVED, separators=(",", ":")))
    weeks = {}
    for i in primary:
        w = weeks.setdefault(week(i["first_seen"]), {"added": [], "updated": 0, "removed": 0})
        w["added"].append(i)
        if i["updated"] != i["first_seen"]: weeks.setdefault(week(i["updated"]), {"added": [], "updated": 0, "removed": 0})["updated"] += 1
    for k, d in REMOVED.items(): weeks.setdefault(week(d), {"added": [], "updated": 0, "removed": 0})["removed"] += 1
    new_out = []
    for wk in sorted(weeks, reverse=True)[:12]:
        w = weeks[wk]; adds = sorted(w["added"], key=lambda i: (-i.get("q", 0), i["id"]))
        by_type = {}
        for i in adds: by_type[i["type"]] = by_type.get(i["type"], 0) + 1
        new_out.append({"week": wk, "added": len(adds), "updated": w["updated"], "removed": w["removed"], "by_type": by_type,
                        "top": [card(i) | {"f": i["first_seen"]} for i in adds if not i.get("blocked") and i.get("q", 0) >= 60][:40]})
    (HUB / "new.json").write_text(json.dumps({"date": today, "weeks": new_out}, ensure_ascii=False, separators=(",", ":")))
    # RSS of the newest additions (written next to the /new/ page)
    from xml.sax.saxutils import escape as xe
    recent = sorted([i for i in primary if not i.get("blocked") and i.get("q", 0) >= 60], key=lambda i: (i["first_seen"], i.get("q", 0)), reverse=True)[:50]
    rss = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>',
           '<title>Skilo — What\'s new</title><link>https://skilo.site/new/</link>',
           '<atom:link href="https://skilo.site/new/rss.xml" rel="self" type="application/rss+xml"/>',
           '<description>Skills, agents, MCP servers and prompts Skilo added recently</description><language>en</language>']
    for i in recent:
        d = datetime.datetime.fromisoformat(i["first_seen"]).strftime("%a, %d %b %Y 00:00:00 +0000")
        rss.append(f"<item><title>{xe((i['title'] or i['name']) + ' (' + i['type'] + ')')}</title><link>https://skilo.site/i/{i['id']}/</link>"
                   f"<guid isPermaLink=\"true\">https://skilo.site/i/{i['id']}/</guid><pubDate>{d}</pubDate>"
                   f"<description>{xe(i['description'][:300])}</description></item>")
    rss.append("</channel></rss>")
    (ROOT / "new").mkdir(exist_ok=True); (ROOT / "new" / "rss.xml").write_text("\n".join(rss))
    # publishers: one record per publisher across its sources
    pubs = {}
    for rep in report:
        if not rep.get("publisher"): continue
        p = pubs.setdefault(slugify(rep["publisher"]), {"slug": slugify(rep["publisher"]), "name": rep["publisher"], "sources": [], "by_type": {}, "licenses": {},
                                                         "items": 0, "official": rep.get("trust") == "official", "website": rep.get("website")})
        p["sources"].append({"id": rep["id"], "name": rep["name"], "repo": rep.get("repo"), "status": rep.get("status"), "synced": rep.get("synced") or rep.get("last_success"),
                             "items": rep.get("indexed", 0), "classification": rep.get("classification"), "policy": rep.get("policy")})
        p["official"] = p["official"] or rep.get("trust") == "official"
        p["website"] = p["website"] or rep.get("website")
        for i in by_src.get(rep["id"], []):
            p["items"] += 1; p["by_type"][i["type"]] = p["by_type"].get(i["type"], 0) + 1
            p["licenses"][i["license"]["spdx"]] = p["licenses"].get(i["license"]["spdx"], 0) + 1
    for p in pubs.values():
        ids = {s["id"] for s in p["sources"]}
        p["top"] = [card(i) for i in sorted([i for i in primary if i["source"]["id"] in ids and not i.get("blocked")], key=lambda i: -i.get("q", 0))[:12]]
    (HUB / "publishers.json").write_text(json.dumps(sorted(pubs.values(), key=lambda p: -p["items"]), ensure_ascii=False, separators=(",", ":")))
    # collections: real items picked by rules in sync/collections.json
    cols = []
    rank = lambda i: (0 if i.get("original") else 1, 0 if i["review"] == "official" else 1, 0 if i.get("content") else 1, len(i["description"]) < 40, i["title"].lower())
    for c in json.loads((SYNC / "collections.json").read_text()):
        rx = re.compile(c["re"], re.I)
        pick = [i for i in primary if i["type"] in c["types"] and i["review"] != "requires-caution" and i["description"]
                and (c["category"] is None or i["category"] == c["category"] or c["category"] in i["subcategories"])
                and rx.search(i["name"] + " " + i["title"] + " " + i["description"])]
        pick.sort(key=rank); ids = []
        per_type = {}
        for i in pick:
            if per_type.get(i["type"], 0) >= 10: continue
            per_type[i["type"]] = per_type.get(i["type"], 0) + 1; ids.append(i["id"])
            if len(ids) >= 24: break
        byid = {i["id"]: i for i in pick}
        cols.append({k: c[k] for k in ("id", "en", "ar", "den", "dar")} | {"matches": len(pick), "items": [
            {"id": x, "n": byid[x]["title"] or byid[x]["name"], "t": byid[x]["type"], "d": byid[x]["description"][:160], "h": byid[x]["shard"],
             "s": byid[x]["source"]["name"], "o": 1 if byid[x].get("original") else 0, "p": 1 if byid[x].get("static") else 0} for x in ids]})
    (HUB / "collections.json").write_text(json.dumps(cols, ensure_ascii=False))
    # goals: "I want to ..." pages. Items are hand-picked (sync/goals.json) from real ids; a pick that no
    # longer exists, or was hidden by review, is dropped here rather than shown broken.
    byid_all = {i["id"]: i for i in primary}
    goals = []
    for g in json.loads((SYNC / "goals.json").read_text()):
        slots = []
        for sl in g["slots"]:
            picks = []
            for pid in sl["pin"]:
                i = byid_all.get(pid)
                if not i or i["type"] != sl["type"]:
                    log(f"goal {g['id']}: pick {pid} is gone, skipped"); continue
                picks.append({"id": i["id"], "n": i["title"] or i["name"], "d": i["description"][:180], "a": i.get("ar") or 0,
                              "h": i["shard"], "s": i["source"]["name"], "si": i["source"]["id"], "o": 1 if i.get("original") else 0,
                              "r": i["review"], "l": i["license"]["spdx"], "f": 1 if i.get("content") else 0,
                              "x": sorted(k for k, v in i["compat"].items() if v in ("native", "compatible"))})
            if picks: slots.append({"type": sl["type"], "q": sl["q"], "items": picks})
        goals.append({k: g[k] for k in ("id", "en", "ar", "den", "dar")} | {"slots": slots})
    (HUB / "goals.json").write_text(json.dumps(goals, ensure_ascii=False))
    # role packs (sync/packs.json): hand-picked skills that install together with `skilo add-pack <id>`.
    # Only items that still exist, have copied text, passed the scan without a block and are not deprecated are kept.
    packs = []
    for pk in json.loads((SYNC / "packs.json").read_text()):
        keep = []
        for pid in pk["items"]:
            i = byid_all.get(pid)
            if not i or not i.get("content") or i.get("blocked") or i.get("deprecated"):
                log(f"pack {pk['id']}: {pid} missing or not installable, skipped"); continue
            keep.append({"id": i["id"], "n": i["title"] or i["name"], "d": i["description"][:160], "a": i.get("ar") or 0,
                         "s": i["source"]["name"], "l": i["license"]["spdx"], "k": (i.get("scan") or {}).get("s", "unscanned"),
                         "x": sorted(k for k, v in i["compat"].items() if v in ("native", "compatible"))})
        if len(keep) >= 3: packs.append({k: pk[k] for k in ("id", "en", "ar", "den", "dar")} | {"items": keep})
    (HUB / "packs.json").write_text(json.dumps(packs, ensure_ascii=False))
    review = [{"id": i["id"], "title": i["title"], "type": i["type"], "source": i["source"]["id"], "h": i["shard"], "p": 1 if i.get("static") else 0,
               "c": i.get("category"), "d": i["description"][:160], "url": i["source"]["url"], "tags": i["tags"][:8],
               "lic": i["license"]["spdx"], "r": i["review"],
               "why": (["no category"] if not i.get("category") else []) + (["license unknown"] if i["license"]["spdx"] in ("Unknown",) else []) + i.get("caution", []),
               "p": review_priority(i), **({"decl": i["license"]["declared"]} if i["license"].get("declared") else {})}
              for i in primary if needs_review(i)]
    review.sort(key=lambda x: (x["p"], x["source"], x["id"]))
    (HUB / "review.json").write_text(json.dumps(review, ensure_ascii=False))
    shown = [i for i in primary if not i.get("blocked")]      # blocked items keep a stub page but are not counted or listed
    counts = {t: sum(1 for i in shown if i["type"] == t) for t in types}
    cats = {c[0]: sum(1 for i in shown if i["category"] == c[0]) for c in CATEGORIES}
    scan_counts = {}
    for i in primary: scan_counts[(i.get("scan") or {}).get("s", "unscanned")] = scan_counts.get((i.get("scan") or {}).get("s", "unscanned"), 0) + 1
    meta = {"generated": int(time.time()), "total": len(shown), "blocked": len(primary) - len(shown), "scan": scan_counts,
            "translations_folded": sum(CTX_TRANSLATIONS.values()), "low_quality": sum(1 for i in shown if i.get("q", 0) < 40),
            "raw": len(items), "by_type": counts, "by_category": cats,
            "categories": [{"id": c[0], "en": c[1], "ar": c[2], "count": cats[c[0]]} for c in CATEGORIES],
            "tools": COMPAT["tools"], "compat_sources": COMPAT["evidence"], "review_queue": len(review),
            "sources": len([r for r in report if r["id"] != "00"]), "hidden_by_review": hidden, "rejected_by_review": rejected,
            "indexable": sum(1 for i in primary if i.get("static")), "shards": SHARDS,
            "arabic": sum(1 for i in primary if i.get("ar")), "reviewed": sum(1 for i in primary if i.get("reviewed")),
            "sources_ok": sum(1 for r in report if r["id"] != "00" and r["status"] == "ok"),
            "sources_error": sum(1 for r in report if r["status"] == "error")}
    write_sitemaps(primary, report)
    (HUB / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    (HUB / "sources.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    logf = HUB / "sync-log.json"
    hist = json.loads(logf.read_text()) if logf.exists() else []
    hist.insert(0, {"at": int(time.time()), "total": len(primary), "raw": len(items),
                    "errors": {r["id"]: r["errors"] for r in report if r["errors"]}, "changed": [r["id"] for r in report if r.get("changed")]})
    logf.write_text(json.dumps(hist[:30], ensure_ascii=False, indent=1))
    log(f"done: {len(primary)} items ({len(items)} before dedupe), {len(review)} for review")
    return meta

if __name__ == "__main__":
    only = set(sys.argv[1:]) or None
    rep, items = run(only)
    if only:
        # partial runs keep the other sources: last cached state, else the published hub
        ids = ["00"] + [x["id"] for x in json.loads((SYNC / "sources.json").read_text())["sources"]]
        old_rep = {r["id"]: r for r in (json.loads((HUB / "sources.json").read_text()) if (HUB / "sources.json").exists() else [])}
        for sid in ids:
            if sid in only: continue
            f = STATE / f"{sid}.json"
            prev = json.loads(f.read_text()) if f.exists() else published(sid)
            if prev and prev.get("items"): items += prev["items"]
            if (prev and prev.get("items")) or sid in old_rep:
                rep.append(old_rep.get(sid) or {"id": sid, "name": sid, "status": "ok", "errors": []})
        rep.sort(key=lambda r: r["id"])
    meta = write(rep, items, only_partial=bool(only))
    bad = [r for r in rep if r["status"] == "error"]
    print(json.dumps({"total": meta["total"], "by_type": meta["by_type"], "errors": len(bad)}, indent=1))
