import re, sys, pathlib
root = pathlib.Path(sys.argv[1]); B = "/code-to-motion"
P = r"(?:component/|components\b|component-content|skills\b|agents\b|commands\b|settings\b|hooks\b|mcps\b|mods\b|plugins\b|loops\b|templates\b|companies\b|my-components\b|c/\?|trending\b|leaderboard\b|jobs\b|certifications\b|about\b|security\b|developers/|search-index\.json|trending-data\.json|counts\.json|companies\.json|plugins\.json|claude-jobs\.json|certifications\.json|logos/|static/|css/|favicon|logo\.|library\.html|og/|llms|openapi\.json|marketplace\.json|site\.webmanifest|icon-|apple-touch|claude-code-logo|_astro/)"
lit = re.compile(r'([\"\'`])/(' + P + ')')
attr = re.compile(r'\b(href|src|action|poster|data-href|data-url)=(["\'])/(?!/|code-to-motion)')
ent = re.compile(r'(&quot;|&#34;)/(' + P + ')')
stats = {"html":0,"js":0}
for f in root.rglob("*"):
    if f.suffix not in (".html",".js",".mjs",".css",".webmanifest",".xml",".txt"): continue
    t = f.read_text(encoding="utf-8", errors="ignore"); o = t
    if f.suffix == ".html":
        t = attr.sub(lambda m: f'{m[1]}={m[2]}{B}/', t)
        t = ent.sub(lambda m: f'{m[1]}{B}/{m[2]}', t)
    if f.suffix in (".html",".js",".mjs"):
        t = lit.sub(lambda m: f'{m[1]}{B}/{m[2]}', t)
    if f.suffix == ".css":
        t = re.sub(r'url\((["\']?)/(?!/|code-to-motion)', lambda m: f'url({m[1]}{B}/', t)
    if f.suffix == ".webmanifest":
        t = re.sub(r'"(src|start_url|scope)":\s*"/(?!code-to-motion)', lambda m: f'"{m[1]}": "{B}/', t)
    # never double-prefix
    t = t.replace(B + B + "/", B + "/")
    if t != o:
        f.write_text(t, encoding="utf-8"); stats["html" if f.suffix==".html" else "js"] += 1
print(stats)
