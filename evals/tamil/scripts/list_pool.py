import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from wikt import get

members = []
cont = {}
while True:
    d = get({"action": "query", "list": "categorymembers", "cmtitle": "Category:Tamil verbs", "cmlimit": "500", "cmnamespace": "0", "format": "json", "formatversion": "2", **cont})
    members += [m["title"] for m in d["query"]["categorymembers"]]
    if "continue" not in d:
        break
    cont = d["continue"]
print(len(members), file=sys.stderr)

pool = {}
for i in range(0, len(members), 50):
    batch = members[i:i + 50]
    d = get({"action": "query", "prop": "revisions", "rvprop": "ids|content", "rvslots": "main", "titles": "|".join(batch), "format": "json", "formatversion": "2"})
    for p in d["query"]["pages"]:
        if "revisions" not in p:
            continue
        w = p["revisions"][0]["slots"]["main"]["content"]
        m = re.search(r"\{\{(ta-conj[^|}]*)\|([^|}]*)", w)
        pool[p["title"]] = {"template": m.group(1) if m else None, "class": m.group(2) if m else None, "revid": p["revisions"][0]["revid"]}
out = os.path.join(os.path.dirname(__file__), "..", ".cache", "pool.json")
json.dump(pool, open(out, "w"), ensure_ascii=False, indent=0)
with_t = {k: v for k, v in pool.items() if v["template"]}
print(len(pool), len(with_t))
from collections import Counter
print(Counter((v["template"], v["class"]) for v in with_t.values()).most_common())
