# Kannada verb-form golden set v0

Output: `verb-forms-v0.json` (one entry per cell: lemma, gloss, tense, person, register, native, roman, source, confidence, note). `unreadable.json` lists cells left out and why. Built by `../scripts/build.py` from the two sources below.

## Sources

- Spoken register: Penn CCAT, A Grammar of Spoken Kannada, ch. 3 (https://ccat.sas.upenn.edu/plc/kannada/grammar/KannadaChap.3.pdf). Read from the page images (book pp. 50-89), not the OCR text. The source prints Penn romanization only. The Kannada script in `native` for these cells is a mechanical transliteration of the printed romanization (rules in `../scripts/penn_script.py`; a nasal before a homorganic stop is written as anusvara). Penn marks short and long 1st/3rd-person endings as one marker, e.g. -e(nu); per the decision of 2026-12-17 bande and bandenu are the same answer.
- Written register: English Wiktionary verb pages via the MediaWiki API (action=parse, table HTML), fetched 2026-12-17.

## Counts

Total entries: 716. By confidence: read 701, inferred 15, conflict 0.
By confidence and register: read/spoken 203, read/written 498, inferred/spoken 15.
There are no conflict cells: the two sources cover different registers, and no cell has two sources.

Inferred cells (15): imperatives of maaDu, tinnu, koDu built from the printed stem by the imperative rules of 3.1 and 3.3 (book p.52-53); each entry names the rule.

## Verbs and coverage

| Verb | Spoken (Penn) | Written (Wiktionary) |
|---|---|---|
| ಬರು | 32 | 39 |
| ಹೋಗು | 28 | 36 |
| ಮಾಡು | 25 | 40 |
| ತಿನ್ನು | 23 | none |
| ಕುಡಿ | 6 | 40 |
| ಕೊಡು | 23 | 39 |
| ನೋಡು | none | 39 |
| ಹೇಳು | none | 39 |
| ಕೇಳು | none | none |
| ಇರು | 27 | none |
| ಆಗು | 1 | 36 |
| ಬೇಕು | 7 | none |
| ಓದು | none | 39 |
| ಬರೆ | 18 | 40 |
| ಮಲಗು | none | none |
| ಏಳು | none | 40 |
| ಕೂರು | none | 31 |
| ಕುಳಿತುಕೊ | none | none |
| ತೆಗೆದುಕೊ | 24 | none |
| ಮಾತಾಡು | none | none |
| ಮಾತನಾಡು | none | 40 |
| ಗೊತ್ತು | 4 | none |

Penn prints a full present and past paradigm only for baa, hoogu, maaDu, tinnu, koDu, iru, bari (ಬರೆ) and togo. Other verbs appear in Penn only as stems or in example sentences, and those cells are left out.

## Verbs dropped

- ಮಲಗು: Wiktionary page has no conjugation table; Penn prints only the stems malag-/malagid- (p.60). No cells.
- ಕುಳಿತುಕೊ / ಕುಳಿತುಕೊಳ್ಳು: no Wiktionary page (checked ಕುಳಿತುಕೊ, ಕುಳಿತುಕೊಳ್ಳು, ಕುಳಿತುಕೊಳ್ಳಿ); not in Penn. No cells.
- ಕೇಳು: Wiktionary table is malformed (template error, doubled vowel signs); Penn does not give it. No cells.
- ಮಾತಾಡು (the requested spelling): no Wiktionary page, not in Penn. The page ಮಾತನಾಡು exists and is included as its own lemma; whether it counts for the tutor is a decision for the caller.
- ತೆಗೆದುಕೊ: no Wiktionary page (checked ತೆಗೆದುಕೊ, ತೆಗೆದುಕೊಳ್ಳು, ತೆಗೆದುಕೊಳ್ಳಿ). Spoken cells come from Penn togo, which the source equates with tegedu + koLLu (3.8.8, book p.88).
- ಗೊತ್ತು and ಬೇಕು (defective): spoken cells only, from Penn p.79 table (dative-stative, no PNG forms). Wiktionary lists ಬೇಕು as a noun, and has no page for ಗೊತ್ತು.
- ಇರು, ತಿನ್ನು: spoken only; the Wiktionary pages have no conjugation table (ಇರು says "This verb needs an inflection-table template").

## Cells left out (unreadable.json, 27 entries)

- ಆಗು x4: Wiktionary renders an unfilled template placeholder (e.g. {{{104}}}) i
- ಇರು x1: Wiktionary page has no verb conjugation table
- ಓದು x1: page has a template error warning and prints ಓದತು, which does not shar
- ಕೂರು x1: printed form ಕೂರನು / ಕೂರ equals another tense cell of the same verb an
- ಕೂರು x1: printed form ಕೂರರು equals another tense cell of the same verb and pers
- ಕೂರು x1: printed form ಕೂರಳು equals another tense cell of the same verb and pers
- ಕೂರು x1: printed form ಕೂರಿತು equals another tense cell of the same verb and per
- ಕೂರು x1: printed form ಕೂರಿರಿ equals another tense cell of the same verb and per
- ಕೂರು x1: printed form ಕೂರುವು equals another tense cell of the same verb and per
- ಕೂರು x1: printed form ಕೂರೆ / ಕೂರಿ equals another tense cell of the same verb an
- ಕೂರು x1: printed form ಕೂರೆನು / ಕೂರೆ equals another tense cell of the same verb 
- ಕೂರು x1: printed form ಕೂರೆವು equals another tense cell of the same verb and per
- ಕೇಳು x1: Wiktionary table is malformed (template error warning on the page; for
- ಕೊಡು x1: printed form ಕೊಡರು equals another tense cell of the same verb and pers
- ತಿನ್ನು x1: Wiktionary page has no verb conjugation table
- ನೋಡು x1: page has a template error warning and prints ನೋಡತು, which does not sha
- ಬರು x1: printed form ಬರರು equals another tense cell of the same verb and perso
- ಬೇಕು x1: Wiktionary page has no verb conjugation table (ಬೇಕು is listed as a nou
- ಮಲಗು x1: Wiktionary page has no verb conjugation table
- ಹೇಳು x1: page has a template error warning and prints ಹೇಳತು, which does not sha
- ಹೋಗು x4: Wiktionary renders an unfilled template placeholder (e.g. {{{104}}}) i

Other gaps: Penn prints no finite negative paradigm (only barlilla, gottilla, beeDa/beeDi, negative imperatives), so spoken negative cells exist only for those. ಹೋಗು and ಆಗು have no written imperative cells because the Wiktionary template prints placeholders.

## Notes on the Wiktionary data

- Written tables hold the literary paradigm (past -enu, nonpast -uttēne, separate future and negative rows). Third-person plural masc/fem is stored as 3pl, neuter as 3pl_neuter; Penn polite 3pl is stored as 3pl.
- The pages for ಓದು, ಕುಡಿ, ನೋಡು, ಹೇಳು show a template warning. Their cells are kept as printed with a note on each, except the 3sg neuter past of ಓದು, ನೋಡು, ಹೇಳು (printed ಓದತು, ನೋಡತು, ಹೇಳತು), which is left out.
- A finite written cell identical to the same verb and person under another tense is treated as a template error and left out (ಕೂರು whole past row; ಬರು and ಕೊಡು future 3pl). The negative cell of the pair is kept.
- ಮಾತನಾಡು and others print two forms in some cells (e.g. ಓದಿದೆನು and ಓದಿದೆ); both are in `native`.

## Not done

No native-speaker check yet (decision of 2026-12-17: it follows and does not block). Spoken Kannada script is mechanical; a speaker should confirm the spellings used for colloquial forms such as ಹೋಗ್ತೀನಿ.
