# Prefix site-absolute URLs with the GitHub Pages subpath (/code-to-motion).
# Only real tag attributes, island props values and JS string literals that are
# whole paths are touched; text and code samples inside docs are left alone.
import re, sys, pathlib

root = pathlib.Path(sys.argv[1])
B = "/code-to-motion"
P = (r"(?:component/|components\b|component-content|skills\b|agents\b|commands\b|settings\b|hooks\b|mcps\b|mods\b"
     r"|plugins\b|loops\b|templates\b|companies\b|my-components\b|c/|leaderboard\b|about\b|security\b|developers/"
     r"|search-index\.json|trending-data\.json|counts\.json|companies\.json|plugins\.json|logos/|static/|css/|favicon"
     r"|library\.html|mine/|mine-files/|start/|suggest/|kit/|og/|llms|openapi\.json|marketplace\.json|site\.webmanifest|icon-|apple-touch|agentry-mascot|_astro/"
     r"|hub/|item/|explore/|categories/|collections/|my-library/|prompts/|prompt-builder/|workflows/|originals/|sources/"
     r"|docs/|changelog/|faq/|privacy/|terms/|licenses/|report/)")

TAG = re.compile(r"<[a-zA-Z][a-zA-Z0-9-]*\s[^<>]*>")
ATTR = re.compile(r'(\s(?:href|src|action|poster|data-href|data-url|data-copy-url|srcset|content)=)(["\'])/(?!/|code-to-motion)')
# Island props: a JSON string value that IS a path: &quot;/x...&quot; (not an escaped quote inside a longer string).
PROP = re.compile(r'(?<!\\)(&quot;)/(' + P + r')')
# JS: string literal starting with a site path.
LIT = re.compile(r'([\"\'`])/(' + P + r')')
SCRIPT = re.compile(r'(<script\b[^>]*>)(.*?)(</script>)', re.S)

def fix_tag(m):
    tag = m.group(0)
    tag = ATTR.sub(lambda a: f"{a[1]}{a[2]}{B}/", tag)
    if tag.startswith("<astro-island"):
        tag = PROP.sub(lambda a: f"{a[1]}{B}/{a[2]}", tag)
    return tag

stats = {"html": 0, "js": 0}
for f in root.rglob("*"):
    if f.suffix not in (".html", ".js", ".mjs", ".css", ".webmanifest", ".xml", ".txt"):
        continue
    t = f.read_text(encoding="utf-8", errors="ignore"); o = t
    # Canonical / sitemap / og URLs: the main domain serves the site at its root.
    t = t.replace("https://skilo.site" + B + "/", "https://skilo.site/").replace("https://skilo.site" + B + '"', 'https://skilo.site/"')
    if f.suffix == ".html":
        t = TAG.sub(fix_tag, t)
        t = SCRIPT.sub(lambda m: m[1] + (m[2] if 'application/ld+json' in m[1] else LIT.sub(lambda a: f"{a[1]}{B}/{a[2]}", m[2])) + m[3], t)
    elif f.suffix in (".js", ".mjs"):
        t = LIT.sub(lambda a: f"{a[1]}{B}/{a[2]}", t)
    elif f.suffix == ".css":
        t = re.sub(r'url\((["\']?)/(?!/|code-to-motion)', lambda m: f"url({m[1]}{B}/", t)
    elif f.suffix == ".webmanifest":
        t = re.sub(r'"(src|start_url|scope)":\s*"/(?!code-to-motion)', lambda m: f'"{m[1]}": "{B}/', t)
    t = t.replace(B + B + "/", B + "/")
    # Docs copied from Google Workspace use site-relative links to developers.google.com
    t = t.replace('href="' + B + '/workspace/', 'href="https://developers.google.com/workspace/')
    t = t.replace('href="' + B + '/chat/api/', 'href="https://developers.google.com/workspace/chat/api/')
    if t != o:
        f.write_text(t, encoding="utf-8")
        stats["html" if f.suffix == ".html" else "js"] += 1
print(stats)
