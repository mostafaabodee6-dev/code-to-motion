#!/usr/bin/env python3
"""Checks the generated hub/ before it is committed. Exit code 1 keeps the last good version."""
import json, subprocess, sys
from pathlib import Path
HUB = Path(__file__).resolve().parent.parent / "hub"
errors = []
meta = json.loads((HUB / "meta.json").read_text())
seen = set(); total = 0
for f in HUB.glob("index-*.json"):
    for e in json.loads(f.read_text()):
        total += 1
        if e["id"] in seen: errors.append(f"duplicate id {e['id']}")
        seen.add(e["id"])
        if e["c"] is not None and e["c"] not in {c["id"] for c in meta["categories"]}: errors.append(f"bad category {e['id']}")
if total != meta["total"]: errors.append(f"index has {total} items, meta says {meta['total']}")
for f in (HUB / "items").glob("*.json"):
    if f.stat().st_size > 5 * 1024 * 1024: errors.append(f"{f.name} is over 5 MB")
    for it in json.loads(f.read_text()).values():
        if it.get("content") and not it["license"]["redistributable"]: errors.append(f"content copied without permission: {it['id']}")
for f in HUB.rglob("*"):
    if f.is_file() and f.stat().st_size > 25 * 1024 * 1024: errors.append(f"{f} exceeds 25 MiB")
# compare with the committed version: a large drop means a broken source, not real deletions
try:
    old = json.loads(subprocess.run(["git", "show", "HEAD:hub/meta.json"], capture_output=True, text=True, check=True).stdout)
    if meta["total"] < 0.7 * old["total"]: errors.append(f"total dropped from {old['total']} to {meta['total']}")
except Exception:
    pass
if errors:
    print("\n".join(errors[:50])); sys.exit(1)
print(f"hub ok: {total} items")
