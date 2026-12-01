# Sets every download/install counter in the catalog data to 0 (live counts come from Supabase).
import json, pathlib, re, sys
root = pathlib.Path(sys.argv[1]); KEY = re.compile(r'download|install', re.I)
def z(o):
    if isinstance(o, dict):
        return {k: (0 if KEY.search(k) and isinstance(v, (int, float)) and not isinstance(v, bool) else z(v)) for k, v in o.items()}
    if isinstance(o, list): return [z(x) for x in o]
    return o
files = [root/"components.json", root/"trending-data.json", root/"companies.json", root/"search-index.json", *sorted((root/"components").glob("*.json"))]
for f in files:
    if not f.exists(): continue
    d = json.loads(f.read_text(encoding="utf-8")); f.write_text(json.dumps(z(d), ensure_ascii=False, separators=(",", ":")), encoding="utf-8"); print("zeroed", f.name)
