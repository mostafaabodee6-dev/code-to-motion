#!/usr/bin/env python3
"""Writes reports/SOURCES-REPORT.md from hub/sources.json: one row per source with the real numbers of the last sync."""
import json, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
reps = json.loads((ROOT / "hub" / "sources.json").read_text())
meta = json.loads((ROOT / "hub" / "meta.json").read_text())
day = lambda t: time.strftime("%Y-%m-%d", time.gmtime(t)) if t else "—"
ok = [r for r in reps if r["id"] != "00"]
summary = (f"Checked {len(ok)}/125 · with items {sum(1 for r in ok if r.get('indexed'))} · "
           f"metadata/link only {sum(1 for r in ok if r.get('policy') in ('METADATA_ONLY', 'LINK_ONLY'))} · "
           f"only duplicates {sum(1 for r in ok if r['status'] == 'duplicate')} · nothing eligible {sum(1 for r in ok if r['status'] == 'empty')} · "
           f"failed (last good data kept) {sum(1 for r in ok if r['status'] == 'error')}")
out = [f"# Skilo — source report", "", summary, "", f"Generated from the sync of {day(meta['generated'])} (UTC). Total indexed items: **{meta['total']:,}** "
       f"({meta['raw']:,} before removing duplicates). Live version: https://skilo.site/sources/ (one page per source).", "",
       "Columns: found = candidate files the adapters looked at · indexed = items on Skilo · content = items whose own license lets Skilo show the text "
       "(the rest are description + link) · dup = same item already listed from another source · excl = skipped (reasons on the source page) · review = waiting in the admin review queue.", "",
       "| ID | Source | Publisher | Class | Policy | Repository | License (repo) | Status | Found | Indexed | Content | Dup | Excl | Review | Types | Last success | Notes |",
       "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
for r in reps:
    repos = r.get("repos") or ([r["repo"]] if r.get("repo") else [])
    types = ", ".join(f"{k} {v}" for k, v in sorted((r.get("by_type") or {}).items(), key=lambda x: -x[1]))
    excl = "; ".join(f"{k}: {v}" for k, v in (r.get("excluded_reasons") or {}).items())
    note = " ".join(x for x in [r.get("note") or "", ("Excluded — " + excl) if excl else "", ("Error: " + r["errors"][0]) if r.get("errors") else "",
                                "Reference source (compatibility/docs), no components." if "reference" in (r.get("adapters") or []) else ""] if x)
    out.append(f"| {r['id']} | {r['name']} | {r.get('publisher') or ''} | {r.get('classification') or ''} | {r.get('policy') or ''} | {'<br>'.join(repos)} | {r.get('license') or ''} | {r['status']} | {r.get('discovered', '')} | "
               f"{r.get('indexed', 0)} | {r.get('imported_with_content', 0)} | {r.get('duplicates', 0)} | {r.get('excluded', 0)} | {r.get('needs_review', 0)} | {types} | "
               f"{day(r.get('last_success'))} | {note.replace('|', '/')} |")
(ROOT / "reports").mkdir(exist_ok=True)
(ROOT / "reports" / "SOURCES-REPORT.md").write_text("\n".join(out) + "\n")
print("reports/SOURCES-REPORT.md:", len(reps), "sources")
