#!/usr/bin/env python3
"""Source audit from the last sync: one row per registry record (sync/sources.json, all records + Skilo Originals),
merged with the real numbers in hub/sources.json. Writes reports/sources-audit.md, .json and .csv,
and keeps reports/SOURCES-REPORT.md as a pointer. Nothing here is estimated: a missing number is left empty."""
import csv, json, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
reg = json.loads((ROOT / "sync" / "sources.json").read_text())["sources"]
stats = {r["id"]: r for r in json.loads((ROOT / "hub" / "sources.json").read_text())}
meta = json.loads((ROOT / "hub" / "meta.json").read_text())
day = lambda t: time.strftime("%Y-%m-%d", time.gmtime(t)) if t else ""

def state(rec, st):
    if not rec.get("enabled", True): return "DISABLED"
    if not st: return "NOT_SYNCED"
    if st.get("status") == "error": return "FAILED_KEEPING_LAST_GOOD"
    if rec.get("policy") in ("METADATA_ONLY", "LINK_ONLY") or "repo_card" in (rec.get("adapters") or []):
        return "LINK_ONLY" if not st.get("imported_with_content") else "OK"
    if not st.get("indexed"): return "NOTHING_ELIGIBLE" if st.get("status") != "duplicate" else "ONLY_DUPLICATES"
    return "OK"

rows = []
ids = ["00"] + [r["id"] for r in reg if r["id"] != "00"]
recs = {r["id"]: r for r in reg}
recs.setdefault("00", {"id": "00", "name": "Skilo Originals", "publisher": "Skilo", "enabled": True, "policy": "FULL_IMPORT"})
for i in ids:
    r, s = recs[i], stats.get(i) or {}
    scope = r.get("scope") or {}
    rows.append({
        "id": i, "name": r.get("name") or s.get("name"), "publisher": r.get("publisher") or s.get("publisher") or "",
        "group": r.get("group") or "", "classification": r.get("classification") or "", "trust": r.get("trust") or "",
        "policy": r.get("policy") or s.get("policy") or "FULL_IMPORT", "repo": r.get("repo") or ", ".join(r.get("repos") or []),
        "website": r.get("website") or "", "license": s.get("license") or ", ".join(sorted((s.get("licenses") or {}).keys())),
        "enabled": r.get("enabled", True), "state": state(r, s), "sync_status": s.get("status", ""),
        "discovered": s.get("discovered", s.get("found", "")), "eligible": s.get("eligible", ""), "published": s.get("indexed", ""),
        "with_content": s.get("imported_with_content", ""), "link_only": s.get("link_only", ""),
        "duplicates": s.get("duplicates", ""), "excluded": s.get("excluded", ""), "translations_folded": s.get("translations_folded", ""),
        "pending_review": s.get("needs_review", ""), "indexable_pages": s.get("indexable_pages", ""),
        "by_type": s.get("by_type") or {}, "excluded_reasons": s.get("excluded_reasons") or {},
        "scope_excludes": scope.get("exclude") or [], "last_success": day(s.get("last_success")),
        "errors": s.get("errors") or [], "note": r.get("note") or "",
    })

count = lambda st: sum(1 for x in rows if x["state"] == st)
num = lambda k: sum(x[k] for x in rows if isinstance(x[k], int))
summary = {
    "generated": day(meta["generated"]), "registry_records": len(reg), "rows": len(rows),
    "states": {st: count(st) for st in sorted({x["state"] for x in rows})},
    "published_total": meta["total"], "blocked_by_scan": meta.get("blocked", 0), "raw_before_dedupe": meta.get("raw"),
    "discovered": num("discovered"), "eligible": num("eligible"), "published_sum": num("published"),
    "with_content": num("with_content"), "link_only": num("link_only"), "duplicates": num("duplicates"),
    "excluded": num("excluded"), "translations_folded": num("translations_folded"), "pending_review": num("pending_review"),
    "by_type": meta["by_type"], "scan": meta.get("scan", {}),
}
out_dir = ROOT / "reports"; out_dir.mkdir(exist_ok=True)
(out_dir / "sources-audit.json").write_text(json.dumps({"summary": summary, "sources": rows}, ensure_ascii=False, indent=1) + "\n")
cols = ["id", "name", "publisher", "classification", "policy", "repo", "license", "state", "discovered", "eligible", "published",
        "with_content", "link_only", "duplicates", "excluded", "translations_folded", "pending_review", "last_success", "note"]
with open(out_dir / "sources-audit.csv", "w", newline="") as f:
    w = csv.writer(f); w.writerow(cols + ["by_type", "excluded_reasons", "scope_excludes", "errors"])
    for x in rows:
        w.writerow([x[c] for c in cols] + [json.dumps(x["by_type"]), json.dumps(x["excluded_reasons"], ensure_ascii=False),
                                         ";".join(x["scope_excludes"]), " | ".join(x["errors"])])
cell = lambda v: str(v).replace("|", "/").replace("\n", " ")
md = [f"# Skilo — sources audit ({len(reg)} registry records + Skilo Originals)", "",
      f"Generated from the sync of {summary['generated']} (UTC). Machine-readable: `reports/sources-audit.json`, `reports/sources-audit.csv`. "
      "Live: https://skilo.site/sources/", "",
      f"- Published items: **{summary['published_total']:,}** (after removing duplicates and folding translations; "
      f"{summary['blocked_by_scan']} more hidden by the security scan)",
      f"- Discovered candidate files: {summary['discovered']:,} · eligible: {summary['eligible']:,} · with copied text: {summary['with_content']:,} · "
      f"link/metadata only: {summary['link_only']:,} · duplicates merged: {summary['duplicates']:,} · excluded: {summary['excluded']:,} · "
      f"translations folded: {summary['translations_folded']:,} · waiting for review: {summary['pending_review']:,}",
      "- Source states: " + ", ".join(f"{k} {v}" for k, v in summary["states"].items()), "",
      "States: OK = items published · LINK_ONLY = listed with description and link only (license or source policy) · "
      "NOTHING_ELIGIBLE = checked, nothing passed the rules · ONLY_DUPLICATES = everything already listed from another source · "
      "DISABLED = not synced (reason in notes) · FAILED_KEEPING_LAST_GOOD = last sync failed, previous data kept.", "",
      "| ID | Source | Publisher | Class | Policy | Repository | License | State | Found | Eligible | Published | Text | Link | Dup | Excl | Transl. | Review | Types | Last OK | Notes |",
      "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
for x in rows:
    types = ", ".join(f"{k} {v}" for k, v in sorted(x["by_type"].items(), key=lambda kv: -kv[1]))
    notes = " ".join(t for t in [x["note"], ("Excluded — " + "; ".join(f"{k}: {v}" for k, v in x["excluded_reasons"].items())) if x["excluded_reasons"] else "",
                                 ("Scope excludes: " + ", ".join(x["scope_excludes"])) if x["scope_excludes"] else "",
                                 ("Error: " + x["errors"][0]) if x["errors"] else ""] if t)
    md.append("| " + " | ".join(cell(v) for v in [x["id"], x["name"], x["publisher"], x["classification"], x["policy"], x["repo"], x["license"], x["state"],
              x["discovered"], x["eligible"], x["published"], x["with_content"], x["link_only"], x["duplicates"], x["excluded"],
              x["translations_folded"], x["pending_review"], types, x["last_success"], notes]) + " |")
(out_dir / "sources-audit.md").write_text("\n".join(md) + "\n")
(out_dir / "SOURCES-REPORT.md").write_text("# Skilo — source report\n\nMoved to [sources-audit.md](sources-audit.md) "
                                           "(also as [JSON](sources-audit.json) and [CSV](sources-audit.csv)).\n")
print("reports/sources-audit.*:", len(rows), "rows,", summary["states"])
