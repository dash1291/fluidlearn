import json, os, re, sys, unicodedata
sys.path.insert(0, os.path.dirname(__file__))
from tables import tamil_frames, rows_of, cell_forms

HERE = os.path.dirname(__file__)

PERSON = {
    "1p sg.": "1sg",
    "2p sg.": "2sg",
    "3p sg. masculine": "3sg_masc",
    "3p sg. feminine": "3sg_fem",
    "3p sg. honorific": "3sg_honorific",
    "3p sg. neuter": "3sg_neuter",
    "1p pl.": "1pl",
    "2p pl. (polite sg.)": "2pl_polite",
    "3p pl. epicene": "3pl_epicene",
    "3p pl. neuter": "3pl_neuter",
}
FINITE_TENSE = {"present": "present", "past": "past", "future": "future", "imperative": "imperative", "negative": "negative", "future negative": "future_negative", "prohibitive": "prohibitive"}
NONFINITE_TENSE = {"present": "nonfinite_present", "past": "nonfinite_past", "future": "nonfinite_future", "negative": "nonfinite_negative"}
NONFINITE_ROW = {
    "adjectival participle": "adjectival_participle",
    "sg. masculine verbal noun": "verbal_noun_sg_masc",
    "sg. feminine verbal noun": "verbal_noun_sg_fem",
    "sg. honorific verbal noun": "verbal_noun_sg_honorific",
    "sg. neuter verbal noun": "verbal_noun_sg_neuter",
    "pl. epicene verbal noun": "verbal_noun_pl_epicene",
    "pl. neuter verbal noun": "verbal_noun_pl_neuter",
}
OTHER_ROW = {"infinitive": "infinitive", "potential": "potential", "cohortative": "cohortative", "conditional": "conditional", "adverbial participle": "adverbial_participle", "gerund": "gerund"}
OTHER_COL = {"plain": "plain", "negative": "negative"}


def clean(s):
    return re.sub(r"\s+", " ", s.replace("\xa0", " ")).strip()


def label_of(th):
    """Row label without the pronoun link that follows it."""
    kids = th.kids
    parts = []
    for k in kids:
        if isinstance(k, str):
            parts.append(k)
        elif k.tag == "a":
            break
        else:
            parts.append(k.text())
    return clean("".join(parts))


def spans(r):
    out, col = [], 0
    for c in r:
        w = int(c.attrs.get("colspan", "1") or "1")
        out.append((col, col + w))
        col += w
    return out


def read_table(table):
    """Yield (tense, person_detail, row_label, col_label, forms, raw) for every non-empty cell."""
    section = None
    heads = []
    for r in rows_of(table):
        if not r:
            continue
        if all(c.tag == "th" for c in r):
            labs = [clean(c.text()) for c in r]
            if labs[0] == "finite forms":
                section = "finite"
            elif labs[0] == "non-finite forms":
                section = "nonfinite"
            elif labs[0] == "" and "plain" in labs:
                section = "other"
            else:
                continue
            heads = [(lab, a, b) for lab, (a, b) in zip(labs, spans(r))]
            continue
        row_label = label_of(r[0])
        sp = spans(r)
        seen = {}
        for c, (a, b) in zip(r[1:], sp[1:]):
            col = next((lab for lab, x, y in heads if x <= a < y), "")
            forms, full = cell_forms(c)
            raw = clean(full)
            if not raw:
                continue
            if section == "finite":
                tense, person = FINITE_TENSE[col], PERSON[row_label]
            elif section == "nonfinite":
                tense, person = NONFINITE_TENSE[col], NONFINITE_ROW[row_label]
            else:
                tense = OTHER_ROW[row_label]
                n = seen[col] = seen.get(col, 0) + 1
                person = OTHER_COL[col] + ("" if n == 1 else "_" + str(n))
            yield tense, person, row_label, col, forms, raw
