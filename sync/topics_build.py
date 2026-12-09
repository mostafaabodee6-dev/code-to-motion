"""Topic pages (/topics/<id>/): real catalog items grouped around one tool or task people search for
(Canva, Excel, SEO, OCR ...). The list of topics and their wording is hand-written in sync/topics.json;
the items, counts and sources are computed from the catalog on every sync. A topic with too few
matching items is left out instead of publishing a thin page."""
import json
import re

GROUPS = [("skill", ("skill",)), ("mcp", ("mcp",)), ("agent", ("agent",)), ("prompt", ("prompt",)),
          ("more", ("command", "plugin", "power", "workflow", "hook", "tool", "instruction", "example", "tutorial"))]
PER_GROUP = 8
MIN_ITEMS = 6


def _hay(i):   # title and file name only: auto tags come from the description and pull in loose matches
    return (i.get("title") or "") + " " + (i.get("name") or "")


def _rank(i, rx):
    scan = (i.get("scan") or {}).get("s")
    title = i.get("title") or i.get("name") or ""
    return (0 if rx.search(title) else 1,                               # the topic is in the title itself
            1 if re.match(r"^[^A-Za-z\u0600-\u06ff]", title) else 0,     # file-name style titles (".editorconfig", "@scope/pkg")
            0 if i.get("original") else 1, 0 if scan == "clean" and i.get("content") else 1,
            0 if i.get("review") == "official" else 1, -int(i.get("q") or 0), 0 if i.get("ar") else 1, title.lower())


def build_topics(primary, card, topics, tools):
    ok = [i for i in primary if not i.get("blocked") and not i.get("deprecated") and (i.get("description") or "").strip()
          and int(i.get("q") or 0) >= 40]
    out = []
    for t in topics:
        rx = re.compile(t["rx"], re.I)
        strong = [i for i in ok if rx.search(_hay(i))]
        pool = sorted(strong, key=lambda i: _rank(i, rx))
        cap = 3 if len(strong) >= 40 else 8   # a one-brand topic (Canva) is mostly that brand's own items
        groups, picked, titles = [], set(), set()
        for gid, types in GROUPS:
            per_src, items = {}, []
            for i in pool:
                if i["type"] not in types or i["id"] in picked: continue
                key = re.sub(r"[^a-z0-9؀-ۿ]+", "", (i.get("title") or i["name"]).lower())
                if key in titles: continue
                sid = (i.get("source") or {}).get("id")
                if per_src.get(sid, 0) >= cap: continue
                per_src[sid] = per_src.get(sid, 0) + 1; titles.add(key); picked.add(i["id"]); items.append(card(i))
                if len(items) >= PER_GROUP: break
            if items: groups.append({"type": gid, "items": items, "total": sum(1 for i in strong if i["type"] in types)})
        if len(picked) < MIN_ITEMS:
            continue
        srcs = {}
        for i in strong: srcs[i["source"]["name"]] = srcs.get(i["source"]["name"], 0) + 1
        by_type = {}
        for i in strong: by_type[i["type"]] = by_type.get(i["type"], 0) + 1
        works = {}
        for tl in tools:
            n = sum(1 for i in strong if (i.get("compat") or {}).get(tl["id"]) in ("native", "compatible"))
            if n: works[tl["id"]] = {"name": tl["name"], "n": n}
        out.append({k: t[k] for k in ("id", "en", "ar", "kw_ar", "den", "dar")} | {
            "total": len(strong), "by_type": by_type, "groups": groups,
            "official": sum(1 for i in strong if i.get("review") == "official"),
            "clean": sum(1 for i in strong if (i.get("scan") or {}).get("s") == "clean"),
            "with_ar": sum(1 for i in strong if i.get("ar")),
            "sources": sorted(srcs.items(), key=lambda x: -x[1])[:6], "works": works,
            "_ids": sorted(i["id"] for i in strong)})
    # related topics: the ones sharing the most items
    for a in out:
        sa = set(a["_ids"])
        rel = sorted(((len(sa & set(b["_ids"])), b["id"]) for b in out if b is not a), reverse=True)
        a["related"] = [bid for n, bid in rel if n][:6]
    for a in out: a.pop("_ids")
    return out


def assign_topics(primary, topics, built):
    """it["topics"] = [[id, en, ar], ...] for published topics whose pattern is in the item's title (at most 3)."""
    live = {t["id"]: t for t in built}
    rxs = [(t["id"], re.compile(t["rx"], re.I)) for t in topics if t["id"] in live]
    for i in primary:
        h = _hay(i)
        hit = [[tid, live[tid]["en"], live[tid]["ar"]] for tid, rx in rxs if rx.search(h)][:3]
        if hit: i["topics"] = hit
        else: i.pop("topics", None)
