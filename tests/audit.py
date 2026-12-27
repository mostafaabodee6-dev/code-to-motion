#!/usr/bin/env python3
"""Dependency audit gate: fails on high/critical advisories in site-src dependencies, except packages reviewed in
tests/audit-allow.json (build-time only, with the reason recorded there)."""
import json, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
allow = set(json.loads((ROOT / "tests" / "audit-allow.json").read_text())["packages"])
r = subprocess.run(["npm", "audit", "--omit=dev", "--package-lock-only", "--json"], cwd=ROOT / "site-src", capture_output=True, text=True)
try:
    result = json.loads(r.stdout)
    if "error" in result or not isinstance(result.get("vulnerabilities"), dict):
        raise ValueError("npm audit did not return a vulnerability report")
    vulns = result["vulnerabilities"]
except (ValueError, TypeError):
    print("Dependency audit unavailable; refusing to report a clean result", file=sys.stderr)
    sys.exit(1)
bad = [(k, v["severity"]) for k, v in vulns.items() if v["severity"] in ("high", "critical") and k not in allow]
for k, v in sorted(vulns.items()): print(f"{v['severity']:9} {k}{'  (reviewed: build-time only)' if k in allow else ''}")
if bad:
    for package, _ in bad:
        for advisory in vulns[package].get("via", []):
            if isinstance(advisory, dict):
                print(package, advisory.get("title"), advisory.get("url"))
    print("New high/critical advisories:", bad)
    sys.exit(1)
print("audit ok")
