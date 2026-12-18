# Tamil written-forms answer key: source

Source: English Wiktionary (https://en.wiktionary.org), the conjugation table of each Tamil verb page, fetched with the MediaWiki API (`action=parse`, `prop=text|revid|wikitext`, `formatversion=2`) on 2026-12-18. Wiktionary text is available under CC BY-SA.

- Pool: `list=categorymembers` of Category:Tamil verbs (1522 pages), wikitext of each in batches of 50 titles to read the `ta-conj-auto`, `ta-conj` or `ta-conj-table-2` call. The class of a verb is the first argument of that call as printed in the wikitext (for example `{{ta-conj-auto|2|imperat_pl=வாருங்கள்|...}}` for வா).
- Tables: the "Conjugation of <lemma>" box in the Tamil section. It is one HTML table with three blocks: finite forms (7 columns by 10 persons), non-finite forms (4 tense columns by 7 rows) and infinitive, potential, cohortative, conditional, adverbial participle and gerund. Cells are read by row and column, with column spans, from the `Taml` span; the transliteration is the text after it. Empty cells (for example the imperative of the 3rd person) are not cells.
- Revision: each page's revision id from the same `action=parse` response is stored in every cell as `source.revision_id`.
- Client: descriptive generic User-Agent, one request per second at most, retry with doubling wait on 429 or 503. Fetched responses are cached in `evals/tamil/.cache/` (gitignored) so reruns do not refetch.
- Homographs: a page with a conjugation table under each of two etymology or verb sections gives two verb entries, one per section, each with the gloss and class of its own section; the entry id is `headword:class`. Two tables under one section are merged into one entry.
- Nothing from model memory is in any form. The expected person endings in `scripts/build.py` are used only to flag a cell, never to write one.

The checks and counts are in `README.md`. Pages without a table or with an unreadable one go in `unreadable.json` (none among the 79).
