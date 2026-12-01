# Post-build fixes for skilo.site (served from the domain root).
# Docs copied from Google Workspace use site-relative links to developers.google.com.
import sys, pathlib
root = pathlib.Path(sys.argv[1]); n = 0
for f in root.rglob("*.html"):
    t = f.read_text(encoding="utf-8", errors="ignore"); o = t
    t = t.replace('href="/workspace/', 'href="https://developers.google.com/workspace/').replace('href="/chat/api/', 'href="https://developers.google.com/workspace/chat/api/')
    if t != o: f.write_text(t, encoding="utf-8"); n += 1
print({"fixed": n})
