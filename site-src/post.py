# Post-build fixes for skilo.site (served from the domain root).
# 1. Docs copied from Google Workspace use site-relative links to developers.google.com.
# 2. Astro gives each island a random uid on every build; number them per page instead so a rebuild with
#    unchanged data produces identical files (keeps the daily sync commits small).
import re, sys, pathlib
root = pathlib.Path(sys.argv[1]); n = 0
UID = re.compile(r'<astro-island uid="[^"]*"')
for f in root.rglob("*.html"):
    t = f.read_text(encoding="utf-8", errors="ignore"); o = t
    t = t.replace('href="/workspace/', 'href="https://developers.google.com/workspace/').replace('href="/chat/api/', 'href="https://developers.google.com/workspace/chat/api/')
    k = iter(range(1, 10**6))
    t = UID.sub(lambda m: f'<astro-island uid="u{next(k)}"', t)
    if t != o: f.write_text(t, encoding="utf-8"); n += 1
print({"rewritten": n})
