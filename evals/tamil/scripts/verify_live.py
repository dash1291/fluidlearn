import json, os, random, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from wikt import get
from extract import read_table
from tables import tamil_frames

OUT = os.path.join(os.path.dirname(__file__), "..")
n = int(sys.argv[1]) if len(sys.argv) > 1 else 15
seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
cells = json.load(open(os.path.join(OUT, "written-forms-v1.json"), encoding="utf8"))
picked = random.Random(seed).sample(cells, n)
live = {}
ok = 0
for c in picked:
    lemma = c["lemma"]
    if lemma not in live:
        d = get({"action": "parse", "page": lemma, "prop": "text|revid", "format": "json", "formatversion": "2"}, cache=False)["parse"]
        frames = tamil_frames(d["text"])
        forms = {}
        for i, f in enumerate(frames):
            if f["etymology"] != frames[0]["etymology"]:
                continue
            for t, p, rl, col, fs, raw in read_table(f["table"]):
                forms.setdefault((t, p), []).append(unicodedata.normalize("NFC", fs[0]))
        live[lemma] = (d["revid"], forms)
    rev, forms = live[lemma]
    got = list(dict.fromkeys(forms.get((c["tense"], c["person_detail"]), [])))
    match = got == c["native"]
    ok += match
    print("MATCH" if match else "DIFF ", c["lemma"], c["tense"], c["person_detail"], c["native"], got, "rev", c["source"]["revision_id"], "->", rev)
print(ok, "of", n)
