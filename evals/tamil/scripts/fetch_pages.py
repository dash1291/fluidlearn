import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from wikt import get

HERE = os.path.dirname(__file__)
verbs = open(os.path.join(HERE, "..", "verbs.txt"), encoding="utf8").read().split()
out = {}
for v in verbs:
    d = get({"action": "parse", "page": v, "prop": "text|revid|wikitext", "format": "json", "formatversion": "2"})
    if "parse" not in d:
        print("no page", v, file=sys.stderr)
        continue
    out[v] = {"revid": d["parse"]["revid"], "html": d["parse"]["text"], "wikitext": d["parse"]["wikitext"]}
json.dump(out, open(os.path.join(HERE, "..", ".cache", "pages.json"), "w", encoding="utf8"), ensure_ascii=False)
print(len(out), len(verbs))
