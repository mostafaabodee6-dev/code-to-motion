# Builds the "Made by Abdulrahman" data from the CODE TO MOTION kit zips.
# Usage: python3 scripts/gen-mine.py <path-to-code-to-motion-repo>
import json, re, sys, zipfile, pathlib
repo = pathlib.Path(sys.argv[1])
out_files = pathlib.Path("public/mine-files"); out_files.mkdir(parents=True, exist_ok=True)
items = []
def front(md):
    m = re.match(r"^---\n(.*?)\n---\n?(.*)$", md, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            k, _, v = line.partition(":")
            if v: meta[k.strip()] = v.strip().strip('"').strip("'")
        return meta, m.group(2)
    return meta, md
for kind, zname, pat in [("skill", "06-AI-Skills.zip", r"claude-code/\.claude/skills/([^/]+)/SKILL\.md$"),
                         ("agent", "07-AI-Agents.zip", r"claude-code/\.claude/agents/([^/]+)\.md$")]:
    zf = zipfile.ZipFile(repo / "kit" / zname)
    for n in sorted(zf.namelist()):
        m = re.search(pat, n)
        if not m: continue
        slug = m.group(1)
        md = zf.read(n).decode("utf-8")
        meta, body = front(md)
        title = re.search(r"^#\s+(.+)$", body, re.M)
        (out_files / f"{kind}s").mkdir(exist_ok=True)
        (out_files / f"{kind}s" / f"{slug}.md").write_text(md, encoding="utf-8")
        items.append({
            "kind": kind, "slug": slug,
            "name": meta.get("name", slug),
            "title": (title.group(1).strip() if title else slug.replace("-", " ").title()),
            "description": meta.get("description", ""),
            "content": md,
            "installPath": f".claude/skills/{slug}/SKILL.md" if kind == "skill" else f".claude/agents/{slug}.md",
            "bundle": f"kit/{zname}",
        })
pathlib.Path("src/data/mine.json").write_text(json.dumps(items, ensure_ascii=False), encoding="utf-8")
print(len(items), "items:", sum(i["kind"] == "skill" for i in items), "skills,", sum(i["kind"] == "agent" for i in items), "agents")
