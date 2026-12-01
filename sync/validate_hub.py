#!/usr/bin/env python3
"""Checks the generated hub/ before it is committed. Exit code 1 keeps the last good version."""
import json, subprocess, sys
from pathlib import Path
HUB = Path(__file__).resolve().parent.parent / "hub"
errors = []
meta = json.loads((HUB / "meta.json").read_text())
seen = set(); total = 0
rows_all = []
for f in HUB.glob("search-*.json"):
    idx = json.loads(f.read_text()); rows_all += idx["rows"]
for r in rows_all:
    total += 1
    if r[0] in seen: errors.append(f"duplicate id {r[0]}")
    seen.add(r[0])
    if r[5] >= len(idx["c"]): errors.append(f"bad category {r[0]}")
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
