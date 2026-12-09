"""Topic pages: items are matched by title, thin topics are dropped, one source cannot fill a broad topic."""
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "sync"))
from topics_build import build_topics, assign_topics


def item(n, title, typ="skill", src="s1", desc="does things", q=80):
    return {"id": f"i{n}", "title": title, "name": title.lower(), "type": typ, "description": desc, "q": q,
            "source": {"id": src, "name": src}, "license": {"spdx": "MIT"}, "compat": {"claude-code": "native"}, "scan": {"s": "clean"}}


def card(i): return {"id": i["id"], "n": i["title"]}


TOPIC = [{"id": "canva", "rx": "\\bcanva\\b", "en": "Canva", "ar": "كانفا", "kw_ar": "x", "den": "d", "dar": "د"}]
TOOLS = [{"id": "claude-code", "name": "Claude Code"}]


class TopicTest(unittest.TestCase):
    def test_title_match_only_and_min_items(self):
        items = [item(k, f"Canva thing {k}") for k in range(5)] + [item(9, "Other", desc="works with canva")]
        self.assertEqual(build_topics(items, card, TOPIC, TOOLS), [])          # 5 < 6: no thin page
        items.append(item(10, "Canva extra"))
        out = build_topics(items, card, TOPIC, TOOLS)
        self.assertEqual(out[0]["total"], 6)
        ids = {c["id"] for g in out[0]["groups"] for c in g["items"]}
        self.assertNotIn("i9", ids)                                             # description-only match is not listed

    def test_blocked_and_low_quality_left_out(self):
        items = [item(k, f"Canva {k}") for k in range(6)] + [item(7, "Canva bad", q=10), dict(item(8, "Canva blocked"), blocked=True)]
        ids = {c["id"] for g in build_topics(items, card, TOPIC, TOOLS)[0]["groups"] for c in g["items"]}
        self.assertFalse({"i7", "i8"} & ids)

    def test_assign(self):
        items = [item(k, f"Canva {k}") for k in range(6)] + [item(20, "Unrelated")]
        built = build_topics(items, card, TOPIC, TOOLS)
        assign_topics(items, TOPIC, built)
        self.assertEqual(items[0]["topics"], [["canva", "Canva", "كانفا"]])
        self.assertNotIn("topics", items[-1])


if __name__ == "__main__":
    unittest.main()
