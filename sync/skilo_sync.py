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

import csv, hashlib, json, os, re, subprocess, sys, time, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SYNC = ROOT / "sync"
HUB = ROOT / "hub"
CACHE = Path(os.environ.get("SKILO_CACHE", SYNC / ".cache"))
STATE = CACHE / "state"
ADAPTER_VERSION = "4"
MAX_CONTENT = 60_000          # characters kept per item
SHARDS = 256
csv.field_size_limit(10**9)

def log(*a): print("[sync]", *a, flush=True)
def sha(s: str) -> str: return hashlib.sha256(s.encode("utf-8", "ignore")).hexdigest()
def slugify(s: str) -> str: return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:80] or "item"

# ───────────── fetching ─────────────
SPARSE = ["/LICENSE*", "/README*", "**/LICENSE*", "SKILL.md", "**/SKILL.md", "**/agents/*.md", "**/commands/*.md",
          "**/patterns/*/system.md", "*.instructions.md", "*.prompt.md", "*.chatmode.md", "*.agent.md", "/prompts.csv",
          "**/plugin.json", "/src/*/README.md", "/src/*/package.json", "/data/seed.json", "/packages/server/marketplaces/**"]

def git(*args, cwd=None, check=True):
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, check=check, timeout=1200).stdout

def fetch_repo(repo: str, sid: str) -> Path:
    d = CACHE / f"s{sid}"
    url = f"https://github.com/{repo}"
    if (d / ".git").exists():
        git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", "HEAD", cwd=d)
        git("reset", "-q", "--hard", "FETCH_HEAD", cwd=d)
    else:
        d.parent.mkdir(parents=True, exist_ok=True)
        git("clone", "-q", "--depth", "1", "--filter=blob:none", "--no-checkout", url, str(d))
        git("sparse-checkout", "init", "--no-cone", cwd=d)
    (d / ".git" / "info" / "sparse-checkout").write_text("\n".join(SPARSE) + "\n")
    git("checkout", "-q", "HEAD", cwd=d)
    return d

# ───────────── licenses ─────────────
LICENSES = [
    ("MIT", r"MIT License|Permission is hereby granted, free of charge", True),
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
                for f in sorted(d.iterdir()):
                    if re.match(r"^(LICENSE|LICENCE|COPYING)(\.(txt|md))?$", f.name, re.I) and f.is_file():
                        spdx, ok = classify_license(f.read_text("utf-8", "ignore"))
                        found = {"spdx": spdx, "redistributable": ok, "file": str(f.relative_to(self.base))}
                        break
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
    ("business", "Business & Marketing", "الأعمال والتسويق", r"market|seo|sales|crm|business|startup|product manag|finance|invoice|account|pricing|customer|ads?\b|campaign|email marketing|copywrit|social media|brand voice|career|resume|interview|hr\b|legal|contract|e-?commerce|shopify|stripe|growth"),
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
    return {t["id"]: rules.get(t["id"], rules.get("*", "unknown")) for t in COMPAT["tools"]}

# ───────────── item builder ─────────────
def make_item(src, kind, name, path, text, desc="", title=None, lic=None, extra_tags=(), install=None, url=None, hint="", meta=None):
    title = title or name.replace("-", " ").replace("_", " ").strip().title()
    desc = re.sub(r"\s+", " ", (desc or "")).strip()[:500]
    blob = f"{name} {title} {desc} {path} {hint}"
    cat, subcats = categorize(blob + " " + text[:3000], hint)
    redis = bool(lic and lic.get("redistributable"))
    flags = caution_flags(text) if text else []
    repo = src.get("repo")
    url = url or (f"https://github.com/{repo}/blob/HEAD/{path}" if repo and path else src.get("website"))
    item = {
        "id": f"{src['id']}-{kind}-{slugify(path or name)}"[:110],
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
        md = f.read_text("utf-8", "ignore"); meta, body = frontmatter(md)
        name = meta.get("name") or f.parent.name
        desc = meta.get("description") or first_paragraph(body)
        lic = lr.for_path(rel); upstream = None
        if src.get("item_source_field"):
            lic, upstream = item_source_license(meta.get("source", ""), lic)
        it = make_item(src, "skill", name, rel, md, desc, first_heading(body), lic,
                       install=skill_install(src.get("repo"), name), hint=f.parent.parent.name)
        if upstream: it["upstream"] = upstream
        items.append(it)
    return items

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
        md = f.read_text("utf-8", "ignore"); meta, body = frontmatter(md)
        name = meta.get("name") or f.stem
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
    """Skilo Originals: Abdulrahman's skills, agents and prompts from the CODE TO MOTION kit."""
    items = []; kit = ROOT / "kit"
    lic = {"spdx": "Skilo Original", "redistributable": True, "file": None}
    for zname, pat, kind in [("06-AI-Skills.zip", r"claude-code/\.claude/skills/([^/]+)/SKILL\.md$", "skill"),
                             ("07-AI-Agents.zip", r"claude-code/\.claude/agents/([^/]+)\.md$", "agent"),
                             ("08-Prompt-Library.zip", r"(pro-prompts|workshop-stages)/([^/]+)\.md$", "prompt")]:
        z = kit / zname
        if not z.exists(): continue
        zf = zipfile.ZipFile(z)
        for n in sorted(zf.namelist()):
            m = re.search(pat, n)
            if not m or n.endswith("README.md") or "CHECKPOINTS" in n or "MASTER-PROMPTS" in n: continue
            md = zf.read(n).decode("utf-8", "ignore"); meta, body = frontmatter(md)
            slug = m.group(m.lastindex)
            name = meta.get("name") or slug
            it = make_item(src, kind, name, f"kit/{zname}#{slug}", md, meta.get("description") or first_paragraph(body),
                           first_heading(body), lic, url=(f"/mine/{kind}/{slug}/" if kind != "prompt" else f"/kit/{zname}"),
                           hint="remotion motion video")
            it["original"] = True; it["review"] = "skilo-original"
            if kind == "skill": it["install"] = {"file_path": f".claude/skills/{slug}/SKILL.md", "page": f"/mine/skill/{slug}/"}
            if kind == "agent": it["install"] = {"file_path": f".claude/agents/{slug}.md", "page": f"/mine/agent/{slug}/"}
            items.append(it)
    return items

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
def run(only=None):
    reg = json.loads((SYNC / "sources.json").read_text())["sources"]
    reg = [{"id": "00", "name": "Skilo Originals", "repo": "mostafaabodee6-dev/code-to-motion", "website": "https://skilo.site/mine/",
            "trust": "official", "adapters": ["originals"], "enabled": True, "local": True}] + reg
    STATE.mkdir(parents=True, exist_ok=True); HUB.mkdir(exist_ok=True)
    report = []; all_items = []
    for src in reg:
        if only and src["id"] not in only: continue
        rep = {"id": src["id"], "name": src["name"], "website": src.get("website"), "repo": src.get("repo"), "trust": src.get("trust"),
               "note": src.get("note"), "adapters": src["adapters"], "enabled": src["enabled"], "status": "ok", "errors": []}
        state_file = STATE / f"{src['id']}.json"
        prev = json.loads(state_file.read_text()) if state_file.exists() else published(src["id"])
        if not src["enabled"]:
            rep["status"] = "disabled"; report.append(rep); continue
        t0 = time.time()
        try:
            base = ROOT if src.get("local") else fetch_repo(src["repo"], src["id"])
            commit = "local" if src.get("local") else git("rev-parse", "HEAD", cwd=base).strip()
            rep["commit"] = commit
            lic_root = next((p for p in [base / n for n in ("LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "COPYING")] if p.exists()), None) if not src.get("local") else None
            rep["license"] = classify_license(lic_root.read_text("utf-8", "ignore"))[0] if lic_root else ("Skilo Original" if src.get("local") else "No root license")
            dynamic = any(a in ("mcp_registry", "originals", "aitmpl_catalog") for a in src["adapters"])
            if prev and prev.get("commit") == commit and prev.get("adapter_version") == ADAPTER_VERSION and not dynamic:
                items = prev["items"]; rep["changed"] = False
            else:
                items = []
                for a in src["adapters"]:
                    if a == "reference": continue
                    out = ADAPTERS[a](src, base)
                    if isinstance(out, tuple): out, note = out; rep["api"] = note
                    items += out
                rep["changed"] = True
            if prev and prev.get("items") and len(items) < 0.5 * len(prev["items"]):
                raise RuntimeError(f"item count dropped from {len(prev['items'])} to {len(items)}; keeping last good data")
            state_file.write_text(json.dumps({"commit": commit, "adapter_version": ADAPTER_VERSION, "synced": int(time.time()), "items": items}, ensure_ascii=False))
            rep["last_success"] = int(time.time())
        except Exception as e:
            rep["status"] = "error"; rep["errors"].append(f"{type(e).__name__}: {str(e)[:300]}")
            items = prev["items"] if prev else []
            rep["last_success"] = prev.get("synced") if prev else None
            log("source", src["id"], "failed:", e)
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
    try:
        req = urllib.request.Request(f"{SUPABASE}/rest/v1/ctm_hub_decisions?select=item_id,action,category",
                                     headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}", "User-Agent": "skilo-sync"})
        with urllib.request.urlopen(req, timeout=20) as r: rows = json.load(r)
        data = {x["item_id"]: x for x in rows}
        cache.write_text(json.dumps(data, ensure_ascii=False, indent=0))
        return data
    except Exception as e:
        log("decisions: using cached copy", type(e).__name__)
        return json.loads(cache.read_text()) if cache.exists() else {}

def write(report, items):
    primary = dedupe(items)
    DEC = review_decisions()
    hidden = 0
    for it in primary:
        d = DEC.get(it["id"])
        if not d: continue
        if d["action"] == "hide": it["_hide"] = True; hidden += 1
        elif d["action"] == "category" and d.get("category") in CATEGORY_IDS: it["category"] = d["category"]; it["reviewed"] = True
        elif d["action"] == "approve": it["reviewed"] = True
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
        rep["duplicates"] = dup_count.get(rep["id"], 0)
        rep["by_type"] = {}
        for i in mine: rep["by_type"][i["type"]] = rep["by_type"].get(i["type"], 0) + 1
        rep["licenses"] = {}
        for i in mine: rep["licenses"][i["license"]["spdx"]] = rep["licenses"].get(i["license"]["spdx"], 0) + 1
        rep["needs_review"] = sum(1 for i in mine if not i.get("category") or i["review"] == "requires-caution")
    # outputs
    items_dir = HUB / "items"; items_dir.mkdir(parents=True, exist_ok=True)
    shards = {}
    # hand-written Arabic descriptions (sync/ar-descriptions.json, keyed by item id)
    ar_path = SYNC / "ar-descriptions.json"
    AR = json.loads(ar_path.read_text()) if ar_path.exists() else {}
    for it in primary:
        if AR.get(it["id"]): it["ar"] = AR[it["id"]]
    STATIC_SOURCES = {"15", "16", "20"}
    for it in primary:
        it.pop("_src_order", None); it.pop("norm", None)
        # items that get their own static, indexable page (/i/<id>/): content we may show, from official,
        # original or hand-picked community sources, and nothing flagged for caution
        it["static"] = bool(it.get("content")) and not it.get("caution") and (
            it["review"] in ("official", "skilo-original") or it["source"]["id"] in STATIC_SOURCES)
        it["shard"] = int(hashlib.md5(it["id"].encode()).hexdigest(), 16) % SHARDS
        shards.setdefault(it["shard"], []).append(it)
    for old in items_dir.glob("*.json"):
        if not re.match(r"^\d{3}\.json$", old.name) or int(old.stem) >= SHARDS: old.unlink()
    for n in range(SHARDS):
        p = items_dir / f"{n:03d}.json"
        body = json.dumps({x["id"]: x for x in sorted(shards.get(n, []), key=lambda x: x["id"])}, ensure_ascii=False, separators=(",", ":"))
        if not p.exists() or p.read_text() != body: p.write_text(body)
    types = sorted({i["type"] for i in primary})
    # one compact search file (columns + lookup tables) instead of one big index per type
    for old in HUB.glob("index-*.json"): old.unlink()
    T = {"t": types, "c": CATEGORY_IDS, "s": sorted({i["source"]["id"] for i in primary}),
         "l": sorted({i["license"]["spdx"] for i in primary}), "r": ["official", "skilo-original", "community", "requires-caution"],
         "x": [t["id"] for t in COMPAT["tools"]]}
    ix = {k: {v: n for n, v in enumerate(vals)} for k, vals in T.items()}
    def order(i): return (0 if i.get("original") else 1, 0 if i["review"] == "official" else 1, 0 if i.get("content") else 1, (i["title"] or i["name"]).lower())
    rows = []
    for i in sorted(primary, key=order):
        mask = 0
        for k, v in i["compat"].items():
            if v in ("native", "compatible") and k in ix["x"]: mask |= 1 << ix["x"][k]
        title = i["title"] or i["name"]
        flags = (1 if i.get("original") else 0) | (2 if i.get("content") else 0) | (4 if i.get("static") else 0)
        u = i["source"]["url"] if (i.get("local_page") or i.get("original")) else 0
        rows.append([i["id"], title, i["name"] if slugify(i["name"]) != slugify(title) else 0, i["description"][:120],
                     ix["t"][i["type"]], ix["c"].get(i["category"], -1), ix["s"][i["source"]["id"]], ix["l"][i["license"]["spdx"]],
                     ix["r"][i["review"]], mask, i["shard"], flags, u, i.get("ar") or 0])
    for old in HUB.glob("search*.json"): old.unlink()
    for ti, t in enumerate(types):
        part = [r for r in rows if r[4] == ti]
        (HUB / f"search-{t}.json").write_text(json.dumps({"v": 1, **T, "rows": part}, ensure_ascii=False, separators=(",", ":")))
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
    review = [{"id": i["id"], "title": i["title"], "type": i["type"], "source": i["source"]["id"], "h": i["shard"], "p": 1 if i.get("static") else 0,
               "c": i.get("category"), "d": i["description"][:160], "url": i["source"]["url"],
               "why": (["no category"] if not i.get("category") else []) + (["license unknown"] if i["license"]["spdx"] in ("Unknown",) else []) + i.get("caution", [])}
              for i in primary if not i.get("reviewed") and (not i.get("category") or i["review"] == "requires-caution" or i["license"]["spdx"] == "Unknown")]
    (HUB / "review.json").write_text(json.dumps(review, ensure_ascii=False))
    counts = {t: sum(1 for i in primary if i["type"] == t) for t in types}
    cats = {c[0]: sum(1 for i in primary if i["category"] == c[0]) for c in CATEGORIES}
    meta = {"generated": int(time.time()), "total": len(primary), "raw": len(items), "by_type": counts, "by_category": cats,
            "categories": [{"id": c[0], "en": c[1], "ar": c[2], "count": cats[c[0]]} for c in CATEGORIES],
            "tools": COMPAT["tools"], "compat_sources": COMPAT["evidence"], "review_queue": len(review),
            "sources": len([r for r in report if r["id"] != "00"]), "hidden_by_review": hidden}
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
    meta = write(rep, items)
    bad = [r for r in rep if r["status"] == "error"]
    print(json.dumps({"total": meta["total"], "by_type": meta["by_type"], "errors": len(bad)}, indent=1))
