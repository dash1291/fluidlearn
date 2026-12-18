import json, os, re, sys, unicodedata
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from extract import read_table
from tables import tamil_frames, first_definition

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..")
pages = json.load(open(os.path.join(OUT, ".cache", "pages.json"), encoding="utf8"))
lemmas = open(os.path.join(OUT, "verbs.txt"), encoding="utf8").read().split()

END8 = {"1sg": "ேன்", "2sg": "ாய்", "3sg_masc": "ான்", "3sg_fem": "ாள்", "3sg_honorific": "ார்", "1pl": "ோம்", "2pl_polite": "ீர்கள்", "3pl_epicene": "ார்கள்"}
STEM_TENSES = ["present", "past", "future", "future_negative"]
FINITE = STEM_TENSES + ["negative", "imperative", "prohibitive"]
VN_SUFFIX = {"verbal_noun_sg_masc": "வன்", "verbal_noun_sg_fem": "வள்", "verbal_noun_sg_honorific": "வர்", "verbal_noun_sg_neuter": "து", "verbal_noun_pl_epicene": "வர்கள்", "verbal_noun_pl_neuter": "வை"}
NONFINITE = ["nonfinite_present", "nonfinite_past", "nonfinite_negative"]

RULES = {
    "unrendered-or-non-tamil": "form is empty or has a character outside the Tamil block and space (placeholder braces, question marks, Latin)",
    "doubled-vowel-sign": "two dependent vowel signs or a virama followed by a vowel sign in a row, after NFC",
    "person-ending": "present, past, future or future negative form of a person does not end with that person's ending",
    "stem-mismatch": "stem (form minus person ending) differs from the stem that most persons of the same verb and tense share; for present, 3sg_neuter and 3pl_neuter are checked against it too",
    "wrong-headword": "finite form does not begin with the first letter of the lemma, so the table is built on another headword",
    "equals-other-tense": "same form printed for one person in two different finite tenses of the verb",
    "verbal-noun-shape": "verbal noun is not the adjectival participle of the same tense plus the verbal noun suffix",
}

GLOSS_OVERRIDES = {
    "அமர்:2": "to settle, sit, agree",
    "தெரி:6": "to make evident; tell, declare, inform",
    "முடி:2": "(intransitive) to end, to conclude, to be complete",
}

BAD_CHAR = re.compile(r"[^஀-௿ ]")
BAD_MARKS = re.compile(r"[ா-்][ா-்]")


def form_rule(f):
    if not f or BAD_CHAR.search(f):
        return "unrendered-or-non-tamil"
    if BAD_MARKS.search(unicodedata.normalize("NFC", f)):
        return "doubled-vowel-sign"
    return None


def classes_in(wikitext):
    return [m.group(1) + "|" + m.group(2) for m in re.finditer(r"\{\{(ta-conj[^|}]*)\|([^|}]*)", wikitext)]


verbs, cells, dropped, unreadable = [], [], [], []
for headword in lemmas:
    lemma = headword
    page = pages.get(headword)
    if page is None:
        unreadable.append({"lemma": lemma, "register": "written", "cell": "all", "reason": "no page"})
        continue
    frames = tamil_frames(page["html"])
    if not frames:
        unreadable.append({"lemma": lemma, "register": "written", "cell": "all", "reason": "page has no conjugation table"})
        continue
    templates = classes_in(page["wikitext"])
    if len(templates) != len(frames):
        unreadable.append({"lemma": lemma, "register": "written", "cell": "all", "reason": "table count %d does not match template count %d, class cannot be assigned" % (len(frames), len(templates))})
        continue
    order = list(dict.fromkeys(f["etymology"] for f in frames))
    units = []
    for e in order:
        used = [i for i, f in enumerate(frames) if f["etymology"] == e]
        units.append((used, first_definition(frames[used[0]]["definitions"])))
    url = "https://en.wiktionary.org/wiki/" + headword
    for used, gloss in units:
        lemma = headword + ":" + templates[used[0]].split("|")[1] if len(units) > 1 else headword
        gloss = GLOSS_OVERRIDES.get(lemma, gloss)
        verb = {"lemma": lemma, "gloss": gloss, "class": [templates[i] for i in used], "revision_id": page["revid"], "tables_on_page": len(frames), "tables_used": len(used)}
        if lemma != headword:
            verb = {"lemma": lemma, "headword": headword, **{k: v for k, v in verb.items() if k != "lemma"}}
        verbs.append(verb)
        grid = defaultdict(list)
        for i in used:
            for tense, person, rl, col, forms, raw in read_table(frames[i]["table"]):
                roman = raw[len(forms[0]):].strip() if raw.startswith(forms[0]) else ""
                grid[(tense, person)].append((forms[0], roman, i, rl, col))
        verb_cells = []
        for (tense, person), items in grid.items():
            keep, bad = [], []
            for f, rom, i, rl, col in items:
                rule = form_rule(unicodedata.normalize("NFC", f))
                if rule:
                    bad.append((f, rule))
                elif f not in [k[0] for k in keep]:
                    keep.append((f, rom, i, rl, col))
            for f, rule in bad:
                dropped.append({"lemma": lemma, "tense": tense, "person_detail": person, "forms": [f], "rule": rule, "other_forms_kept": bool(keep)})
            if not keep:
                continue
            differ = len({k[2] for k in items}) > 1 and len({k[0] for k in items}) > 1
            cell = {
                "lemma": lemma,
                "gloss": gloss,
                "tense": tense,
                "person": person,
                "register": "written",
                "native": [unicodedata.normalize("NFC", k[0]) for k in keep],
                "roman": [k[1] for k in keep],
                "source": {
                    "name": "English Wiktionary, conjugation table (MediaWiki API action=parse)",
                    "url": url,
                    "revision_id": page["revid"],
                    "template": templates[keep[0][2]],
                    "page_or_section": 'Conjugation table, row "%s", column "%s"' % (keep[0][3], keep[0][4]),
                },
                "confidence": "conflict" if differ else "read",
                "note": "Two tables on the page under the same section print different forms for this cell." if differ else "",
                "person_detail": person,
            }
            if lemma != headword:
                cell["headword"] = headword
            verb_cells.append(cell)
        by = {(c["tense"], c["person_detail"]): c for c in verb_cells}

        def drop(c, rule):
            dropped.append({"lemma": lemma, "tense": c["tense"], "person_detail": c["person_detail"], "forms": c["native"], "rule": rule})
            by.pop((c["tense"], c["person_detail"]), None)

        for c in list(by.values()):
            if c["tense"] in FINITE and c["native"][0][0] != headword[0]:
                drop(c, "wrong-headword")
        for t in STEM_TENSES:
            stems = {}
            for p, e in END8.items():
                c = by.get((t, p))
                if c is None:
                    continue
                f = c["native"][0]
                if not f.endswith(e):
                    drop(c, "person-ending")
                else:
                    stems[p] = f[: -len(e)]
            if stems:
                common = Counter(stems.values()).most_common(1)[0][0]
                for p, s in stems.items():
                    if s != common and (t, p) in by:
                        drop(by[(t, p)], "stem-mismatch")
                if t == "present" and common.endswith("கிற"):
                    base = common[: -len("கிற")]
                    for p, tail in (("3sg_neuter", "கிறது"), ("3pl_neuter", "கின்றன")):
                        c = by.get((t, p))
                        if c is None:
                            continue
                        f = c["native"][0]
                        if not f.endswith(tail):
                            drop(c, "person-ending")
                        elif f[: -len(tail)] != base:
                            drop(c, "stem-mismatch")
        seen = defaultdict(list)
        for (t, p), c in by.items():
            if t in STEM_TENSES:
                seen[(p, c["native"][0])].append(c)
        for (p, f), cs in seen.items():
            if len(cs) > 1:
                for c in cs:
                    drop(c, "equals-other-tense")
        for t in NONFINITE:
            adj = by.get((t, "adjectival_participle"))
            for vn, suf in VN_SUFFIX.items():
                c = by.get((t, vn))
                if c is not None and adj is not None and c["native"][0] != adj["native"][0] + suf:
                    drop(c, "verbal-noun-shape")
        cells += list(by.values())

json.dump(cells, open(os.path.join(OUT, "written-forms-v1.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
open(os.path.join(OUT, "written-forms-v1.json"), "a").write("\n")
json.dump(dropped, open(os.path.join(OUT, "dropped.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
json.dump(unreadable, open(os.path.join(OUT, "unreadable.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
json.dump(verbs, open(os.path.join(OUT, "verbs.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
json.dump(RULES, open(os.path.join(OUT, "drop-rules.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
for f in ("dropped.json", "unreadable.json", "verbs.json", "drop-rules.json"):
    open(os.path.join(OUT, f), "a").write("\n")
print(len(verbs), len(cells), len(dropped), len(unreadable))
print(Counter(c["tense"] for c in cells))
print(Counter(d["rule"] for d in dropped))
