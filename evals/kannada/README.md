# Kannada verb-form eval

Scores a model on Kannada verb forms against a source-backed set (`verb-forms-v0.json`: 715 cells, 18 verbs; Penn CCAT spoken grammar and Wiktionary written tables; see `source-README.md`). `unreadable.json` lists cells left out of the set.

## Run

```
env -u ANTHROPIC_API_KEY npx tsx evals/verb-forms/run-verb-eval.ts --variant table --sample 120 --max-cost 2 --concurrency 4
```

Flags: `--language` (default `kannada`), `--model` (default `claude-sonnet-5`; `stub:correct` and `stub:wrong` make no call), `--variant` (`none`, `baseline`, `table` or `rules`), `--data`, `--sample-file`, `--spread-sample`, `--sample N` with `--seed` (fixed stratified sample, N/4 per split x register, identical for both variants), `--concurrency`, `--max-cost` (USD, stops when reached). Without `--sample` every cell is asked.

Models named `openrouter:<id>` (for example `--model openrouter:google/gemini-3.8-flash`) are called over HTTP at `https://openrouter.ai/api/v1/chat/completions` with the same system and user prompts and a strict JSON schema for `form`. The key comes from `OPENROUTER_API_KEY` (the run fails if it is unset) and is never logged. No `reasoning` or `temperature` field is sent, so the model's defaults are what is measured. Cost is OpenRouter's billed `usage.cost`; `output_tokens` includes reasoning tokens, and `meta` holds the provider and `reasoning_tokens`. 429 and 5xx responses are retried up to 3 times.

Claude models run through the Claude Code CLI (`claude -p --safe-mode ... --json-schema`), on the CLI login; `ANTHROPIC_API_KEY`, `ANTHROPIC_OAUTH_TOKEN` and `ANTHROPIC_AUTH_TOKEN` are removed from the child environment. The cost in the log is the CLI's `total_cost_usd` (list-price basis). Another provider is added as another `Ask` function in `evals/verb-forms/run-verb-eval.ts`.

Every request and response with usage is appended to `runs/<timestamp>-<model>-<variant>.jsonl`.

## What a variant is

The system prompt is the tutor's `getSystemPrompt('kannada', 'Kannada', null[, table])`. `baseline` has no table. `table` adds the Verb Form Reference section built from the `table` lemmas only. Each cell is asked as lemma, gloss, tense, person, register, "answer in Kannada script only", returned as one string.

## Score

An answer is right when, after NFC normalisation and removing spaces and trailing punctuation, it equals any form in `native`. Short and long 1st/3rd-person endings count as one answer (-e = -enu, -a = -anu), except when the answer is exactly an accepted form of a different cell with the same lemma, tense and register (for example written negative 1sg ಹೋಗೆನು vs 2sg ಹೋಗೆ). `evals/verb-forms/score.ts` has the rule; `evals/verb-forms/score.test.ts` one case per rule.

## Split

`split.json` assigns each lemma (not each cell) to `table` or `heldout` (seed 4). ಬರು and ಹೋಗು are fixed to `heldout`. Table lemmas: ಇರು ಏಳು ಕುಡಿ ಕೊಡು ಗೊತ್ತು ತಿನ್ನು ಬರೆ ಮಾಡು ಹೇಳು. Cells: table 126 spoken and 238 written; heldout 92 spoken and 260 written. The `table` split shows how well the model follows the table for forms it contains; `heldout` shows whether the table helps on verbs it does not contain.

Data cleanup versus the source set: `person` is one of 1sg, 2sg_informal, 2_polite_pl, 3sg_m, 3sg_f, 3sg_n, 1pl, 3pl, none; the original label is kept in `person_detail` and is what the prompt and the table show. Two accepted forms Wiktionary prints as template artifacts (ಕುಡಿಯಯುವೆ, ಬರೆದುಯುವೆ, written future 1sg) are removed, and the two ಬರು spoken negative-imperative 2sg cells (ಬರ್ ಬಾರ್ದು, ಬರ್ ಬೇಡ) are one cell. The note on the 15 inferred cells now says the cell is not printed in the source.

## First results (claude-sonnet-5, 120 cells, 30 per split x register, seed 1)

| | baseline | table |
|---|---|---|
| all | 72 of 120, 60% | 104 of 120, 87% |
| table / spoken | 20 of 30, 67% | 29 of 30, 97% |
| table / written | 21 of 30, 70% | 29 of 30, 97% |
| heldout / spoken | 14 of 30, 47% | 18 of 30, 60% |
| heldout / written | 17 of 30, 57% | 28 of 30, 93% |

Rescored with the collision rule and the data fixes (`--rescore <jsonl>`, no new model calls): no verdict changed, so the table is identical.

Cost reported by the CLI: baseline $0.92, table $1.01 (list-price basis, run on the subscription). Logs: `runs/2026-12-17T06-10-05-576Z-claude-sonnet-5-baseline.jsonl`, `runs/2026-12-17T06-14-28-222Z-claude-sonnet-5-table.jsonl`.

The three files `2026-12-17T06-08-44-345Z-claude-sonnet-5-table.jsonl`, `06-08-57-560Z-...-baseline.jsonl` and `06-09-20-816Z-...-table.jsonl` come from the first attempt on the API key (before the run moved to the subscription): a 4-cell test, an API baseline run (62 of 120), and an API table run that failed on a low credit balance (99 errors). They are not results.

## Written forms v1 (Wiktionary, 78 verbs outside v0)

`written-forms-v1.json` holds written (standard) forms only, read from the cells English Wiktionary prints (MediaWiki API `action=parse`). No cell comes from model knowledge. Fields, `person` labels and `person_detail` are the same as `verb-forms-v0.json`; register is `written`, confidence `read`, source is the page URL plus table row and column. No lemma overlaps v0.

Counts before round 2: 78 verbs, 2666 cells (nonpast 648, past 404, future 642, negative 684, imperative 144, optative 72, hortative 72). Round 2 removed the 72 hortative cells (see "Round 2: hortative cells removed from the key"); the file now has 2594 cells.

How verbs were picked: Category:Kannada verbs has 232 pages; 171 have a conjugation table, 158 of those are not in v0. From these 158 I chose 80 by hand for everyday, concrete meaning (play, run, buy, sell, fall, sing, wash, think and similar) and left out rare, archaic and compound-idiom entries (for example ಅಂಕಂಗುಡು, ಅಸುರು, ಓಲಗಿಸು, ಕುಸುಬು). The choice covers stems ending in -u, -e, -i and -isu verbs. "Common" is my judgement of meaning; Wiktionary gives no frequency. Glosses are my short English labels. Two of the 80 (ಹೊಡೆ, ಹಚ್ಚು) lost every cell, because their tables are built on ಹೊಡಯ- and ಹೆಚ್ಚ-, so 78 verbs remain.

Verbs: ಆಡು ಅಳು ಈಜು ಓಡು ಕಟ್ಟು ಕರೆ ಕಲಿ ಕಾಣು ಕೇಳು ಕೊಲ್ಲು ಕೊಳ್ಳು ಗೆಲ್ಲು ತಿರುಗು ತಿಳಿ ತುಂಬು ನಗು ನಡೆ ಬಿಡು ಬೀಳು ಬೆಳೆ ಮಾರು ಸಾಯು ಸಿಗು ಸುಡು ಸೇರು ಹಾಡು ಹಾರು ಹಿಡಿ ಹುಟ್ಟು ಹುಡುಕು ಹೊರಡು ಹರಿ ಹೊಳೆ ಇಳಿ ಏರು ಉಣ್ಣು ಊದು ಒಗೆ ತೊಳೆ ತೇಲು ಬಾಳು ಬಡಿ ಬಳಸು ಕಳುಹಿಸು ಕತ್ತರಿಸು ಕೆಮ್ಮು ಅನಿಸು ಎನ್ನು ಅಂಟು ಕಚ್ಚು ಉಜ್ಜು ಎಸು ದಾಟು ನೂಕು ಹರಡು ಹೆದರು ಮರಳು ಮೂಸು ಮೆಚ್ಚು ಯೋಚಿಸು ಪ್ರಯತ್ನಿಸು ಪರೀಕ್ಷಿಸು ಧರಿಸು ಬಯಸು ತಡೆ ತಾಳು ಕಾಪಾಡು ಚರ್ಚಿಸು ಕ್ಷಮಿಸು ಗುರುತಿಸು ಕಾಣಿಸು ಕರಗು ಸೇರಿಸು ಓಡಿಸು ಉಸಿರಾಡು ನೋಡಿಕೊಳ್ಳು ತೋಡು ಹೋರಾಡು

Dropped cells (544, counted before round 2, which also removed the 72 hortative cells; this list covers only the mechanical checks; a cell with several printed forms and one bad form is listed as "(one form)" and kept). Rules, all mechanical on the printed forms:

- unrendered `{{{n}}}` placeholder or empty cell
- doubled vowel sign (for example ಕೇಳುುತ್ತೇನೆ)
- finite cell equal to the negative cell of the same person (the other cell is dropped; a row with 3 or more such hits is dropped whole)
- nonpast, future, negative or volitive form that does not begin with the lemma stem
- every nonpast cell of a page fails that test: the table is built on another headword, the verb is left out
- past printed as the bare-stem negative shape (lemma stem + ೆನು), whole past row dropped
- past form that is the bare lemma stem plus a person ending with no past marker (ಹಿಡಿನು, ಒಗೆಳು, ಕೇಳತು)
- past form that does not start with the past stem shared by the other persons of the same verb (neuter forms: stem minus its last letter, ending ತು or ವು)
- optative printed as stem + ುಲಿ
- future form with the ದುಯುವೆ or ಯಯುವೆ template artifact (only that form is dropped)
- the page for ಒಗೆ prints the same table twice; the first is used

| lemma | reason | cells |
|---|---|---|
| ಈಜು | past form is the bare stem plus | past 3sg_neuter |
| ಕಟ್ಟು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಕರೆ | future form carries | future 1sg (one form) |
| ಕಾಣು | equals another tense | future 3pl |
| ಕೇಳು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಕೇಳು | past form is the bare stem plus | past 3sg_neuter |
| ಕೇಳು | optative printed | optative 3 |
| ಕೊಲ್ಲು | past form is the bare stem plus | past 3sg_neuter |
| ಗೆಲ್ಲು | past form is the bare stem plus | past 3sg_neuter |
| ತಿರುಗು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ತಿಳಿ | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ತಿಳಿ | future form carries | future 1sg (one form) |
| ತುಂಬು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ನಗು | equals another tense | future 3pl |
| ನಡೆ | future form carries | future 1sg (one form) |
| ಬಿಡು | equals another tense | future 3pl |
| ಬೀಳು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಬೆಳೆ | future form carries | future 1sg (one form) |
| ಸಾಯು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಸಿಗು | equals another tense | future 3pl |
| ಸುಡು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹಾಡು | past form is the bare stem plus | past 3sg_neuter |
| ಹಾರು | past form is the bare stem plus | past 3sg_neuter |
| ಹಿಡಿ | doubled vowel sign | past 1sg, past 2sg_informal, past 1pl, past 2_polite_pl, past 3pl_neuter |
| ಹಿಡಿ | past form is the bare stem plus | past 3sg_masc, past 3sg_fem, past 3pl |
| ಹಿಡಿ | future form carries | future 1sg (one form) |
| ಹುಟ್ಟು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಹುಟ್ಟು | past form is the bare stem plus | past 3sg_neuter |
| ಹುಟ್ಟು | optative printed | optative 3 |
| ಹುಡುಕು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹೊಡೆ | doubled vowel sign | past 1sg, past 2sg_informal, past 1pl, past 2_polite_pl, past 3pl_neuter |
| ಹೊಡೆ | printed form does not begin | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 3sg_masc, negative 3sg_fem, negative 3sg_neuter, negative 1pl, negative 2_polite_pl, negative 3pl, negative 3pl_neuter, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl, optative 3 |
| ಹೊಡೆ | every nonpast cell | past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 3pl, future 1sg |
| ಹೊರಡು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಹೊರಡು | past form is the bare stem plus | past 3sg_neuter |
| ಹೊರಡು | optative printed | optative 3 |
| ಹರಿ | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹರಿ | future form carries | future 1sg (one form) |
| ಹೊಳೆ | future form carries | future 1sg (one form) |
| ಇಳಿ | empty cell or unrendered | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter, future 1sg |
| ಏರು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಉಣ್ಣು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಊದು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಒಗೆ | doubled vowel sign | past 1sg, past 2sg_informal, past 1pl, past 2_polite_pl, past 3pl_neuter |
| ಒಗೆ | past form is the bare stem plus | past 3sg_masc, past 3sg_fem, past 3pl |
| ಒಗೆ | future form carries | future 1sg (one form) |
| ತೊಳೆ | future form carries | future 1sg (one form) |
| ತೇಲು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಬಡಿ | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಕತ್ತರಿಸು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಕೆಮ್ಮು | past form is the bare stem plus | past 3sg_neuter |
| ಎನ್ನು | equals another tense | future 3pl |
| ಅಂಟು | past form is the bare stem plus | past 3sg_neuter |
| ಕಚ್ಚು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಉಜ್ಜು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಎಸು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ನೂಕು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹಚ್ಚು | printed form does not begin | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 3sg_masc, negative 3sg_fem, negative 3sg_neuter, negative 1pl, negative 2_polite_pl, negative 3pl, negative 3pl_neuter, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl, optative 3 |
| ಹಚ್ಚು | every nonpast cell | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹರಡು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಹರಡು | optative printed | optative 3 |
| ಹೆದರು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಮರಳು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಮೂಸು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಮೆಚ್ಚು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಪ್ರಯತ್ನಿಸು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಪ್ರಯತ್ನಿಸು | past form is the bare stem plus | past 3sg_neuter |
| ಪ್ರಯತ್ನಿಸು | optative printed | optative 3 |
| ಬಯಸು | doubled vowel sign | nonpast 1sg, nonpast 2sg_informal, nonpast 3sg_masc, nonpast 3sg_fem, nonpast 3sg_neuter, nonpast 1pl, nonpast 2_polite_pl, nonpast 3pl, nonpast 3pl_neuter, future 1sg, future 2sg_informal, future 3sg_masc, future 3sg_fem, future 3sg_neuter, future 1pl, future 2_polite_pl, future 3pl, future 3pl_neuter, negative 1sg, negative 2sg_informal, negative 1pl, imperative 2sg_informal, hortative 1pl, imperative 2_polite_pl |
| ಬಯಸು | past form is the bare stem plus | past 3sg_neuter |
| ಬಯಸು | optative printed | optative 3 |
| ತಡೆ | future form carries | future 1sg (one form) |
| ತಾಳು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಕಾಪಾಡು | past form is the bare stem plus | past 3sg_neuter |
| ಕ್ಷಮಿಸು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಕರಗು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಉಸಿರಾಡು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ತೋಡು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |
| ಹೋರಾಡು | past printed as the bare-stem negative | past 1sg, past 2sg_informal, past 3sg_masc, past 3sg_fem, past 3sg_neuter, past 1pl, past 2_polite_pl, past 3pl, past 3pl_neuter |

Not checked: whether printed forms that pass these tests are right (for example the table prints ಅಳು past ಅಳಿದೆನು); they are stored as printed. The rules do not read the Wiktionary template calls.

## Rules quiz on written forms v1 (claude-sonnet-5)

Question: on written forms of verbs the prompt never shows, does `KANNADA_WRITTEN_RULES_AND_EXAMPLES` (rules plus 5 example verbs) do as well as the 18-verb table, and how much do either help over nothing?

```
npx tsx evals/verb-forms/run-verb-eval.ts --data written-forms-v1.json --variant none|table|rules --sample-file sample-v1.json --spread-sample 150 --seed 1 --max-cost 1.2
```

New flags: `--data <file>` (answer key; with no `split.json` there is one group, reported per tense), `--variant none|baseline|table|rules` (`table` is the 18 v0 verbs, `rules` the rules text, both under the "Verb Form Reference" heading), `--sample-file` (cell keys `lemma|tense|person_detail|register`; written by `--spread-sample N` when absent). `sample-v1.json`: 150 cells, seed 1, round robin over the 7 tenses, at most 3 cells per verb (71 verbs). Other-cell forms for the scorer come from the full data file. A `--rescore <jsonl> --data written-forms-v1.json` run works if the answer key changes.

| | none | table (18 verbs) | rules (5 examples) |
|---|---|---|---|
| system prompt characters | 11113 | 27357 | 17501 |
| cells answered | 150 | 111 (stopped at cost limit, 4 CLI errors) | 150 |
| all | 103 of 150, 69% | 103 of 111, 93% | 129 of 150, 86% |
| same 107 cells without errors | 74 of 107, 69% | 103 of 107, 96% | 92 of 107, 86% |
| nonpast | 2 of 22, 9% | 15 of 16, 94% | 22 of 22, 100% |
| past | 20 of 22, 91% | 15 of 16, 94% | 18 of 22, 82% |
| future | 19 of 22, 86% | 14 of 16, 88% | 22 of 22, 100% |
| negative | 18 of 21, 86% | 16 of 16, 100% | 20 of 21, 95% |
| imperative | 21 of 21, 100% | 16 of 16, 100% | 21 of 21, 100% |
| optative | 21 of 21, 100% | 14 of 15, 93% | 21 of 21, 100% |
| hortative | 2 of 21, 10% | 13 of 16, 81% | 5 of 21, 24% |
| CLI cost (list price) | $1.18 | $1.25 | $1.22 |

Logs: `runs/2026-12-17T07-50-01-130Z-claude-sonnet-5-none.jsonl`, `runs/2026-12-17T07-55-55-642Z-claude-sonnet-5-table.jsonl`, `runs/2026-12-17T08-06-00-115Z-claude-sonnet-5-rules.jsonl`.

The table run is incomplete: each run was capped at $1.2 and the table run stopped at the cap after 111 cells; four of those were CLI failures (not model answers) counted wrong. Total cost $3.65, above the $3 limit of the spec (the per-run cap was set too high).

### Errors, by reading each wrong answer

rules (21 wrong): (a) wrong past stem 4, (b) wrong ending 0, (c) accepted cell looks garbled or atypical 17, (d) other 0.
- (a) ಗೆಲ್ಲು past 2pl: answer ಗೆಲ್ಲಿದಿರಿ, accepted ಗೆದ್ದಿರಿ (irregular past stem ಗೆದ್ದ- in every person of the row). Same for ಕೊಲ್ಲು (ಕೊಲ್ಲಿದಿರಿ vs ಕೊಂದಿರಿ), ಎನ್ನು 3pl (ಎನ್ನಿದರು vs ಎಂದರು), ಹೊರಡು 2pl (ಹೊರಡಿದಿರಿ vs ಹೊರಟ್ಟಿರಿ; the whole row uses ಹೊರಟ್ಟ-).
- (c) hortative 1pl, 16 cells (ಕಲಿ, ಕೊಲ್ಲು, ಆಡು, ಬಾಳು, ಒಗೆ, ತಾಳು, ಕಾಪಾಡು, ಕೆಮ್ಮು, ಕರಗು, ನೂಕು, ಮರಳು, ಹೋರಾಡು, ಕತ್ತರಿಸು, ತೋಡು, ಎಸು, ನೋಡಿಕೊಳ್ಳು): answer stem+ೋಣ (ಕಲಿಯೋಣ), accepted stem+ುವೆ (ಕಲಿಯುವೆ). Evidence: the cell is labelled "suihortative form" under "volitive forms" on the page; 67 of the 72 hortative cells in the key are stem+ುವೆ and only 5 are stem+ೋಣ, so the key's hortative cell is a first-singular-shaped form in a 1pl column, not a stable form of the cell the prompt asks for.
- (c) ಹೊರಡು negative 3pl: answer ಹೊರಡರು, accepted ಹೊರಡುರು. Evidence: the page's negative row is stem+ು+ending (ಹೊರಡುನು, ಹೊರಡುಳು, ಹೊರಡುದು) while 72 of the 78 verbs' 3pl negative cells are stem+ending (ಆಡರು, ಕಲಿಯರು).

table (4 wrong of 107 answered, plus 4 CLI errors): (a) 1: ಹೊರಡು past 2pl, answer ಹೊರಟಿರಿ, accepted ಹೊರಟ್ಟಿರಿ (stem consonant not doubled); (c) 2: ಕರಗು hortative 1pl (ಕರಗೋಣ vs ಕರಗುವೆ), ಬಿಡು hortative 1pl (answer ಬಿಡುವೆ, accepted ಬಿಡೋಣ: one of the 5 stem+ೋಣ cells in the key, so the answer shape is the common one in the key but not the accepted one); (d) 1: ಹಾರು future 2sg, answer "ಹಾರುವೆ/ಹಾರುವಿ", accepted forms ಹಾರುವೆ and ಹಾರುವಿ: the model wrote both forms joined with a slash, so the scorer rejects it.

Reading: outside hortative, none scores 101 of 129 (78%), rules 124 of 129 (96%), table 90 of 95 (95%, 3 of the 5 misses are CLI errors); the gap between rules and table in the all row comes from hortative (rules 5 of 21, table 13 of 16) and past irregular stems (rules 4 wrong, table 1). None is far behind on nonpast (2 of 22): it answers the future shape (ಸುಡುವೆವು for ಸುಡುತ್ತೇವೆ) and, on hortative, the ೋಣ shape.

### Round 2: hortative cells removed from the key (2026-12-17)

All 72 hortative cells (one per verb, labelled 1pl) are removed from `written-forms-v1.json`: 2594 cells remain over the same 78 verbs (nonpast 648, past 404, future 642, negative 684, imperative 144, optative 72). Reason: the source gives no person for the cell (the template parameters are named "suihortative" and "cohortative" in kn-conj-koḷḷu, and no template cell or table row gives a person for them), yet the key labelled it 1pl, and 67 of the 72 hold the stem+ುವೆ shape. The 21 hortative keys are removed from `sample-v1.json` too (129 cells left, same seed-1 picks). `--rescore` now leaves out log rows whose cell is no longer in the key and prints their count.

Rescored with no new model calls (`--rescore <jsonl> --data written-forms-v1.json`; no verdict changed for the remaining cells):

| | none | table (18 verbs) | rules (5 examples) |
|---|---|---|---|
| all | 101 of 129, 78% | 90 of 95, 95% (95 of 129 asked; 3 CLI errors counted wrong) | 124 of 129, 96% |
| nonpast | 2 of 22, 9% | 15 of 16, 94% | 22 of 22, 100% |
| past | 20 of 22, 91% | 15 of 16, 94% | 18 of 22, 82% |
| future | 19 of 22, 86% | 14 of 16, 88% | 22 of 22, 100% |
| negative | 18 of 21, 86% | 16 of 16, 100% | 20 of 21, 95% |
| imperative | 21 of 21, 100% | 16 of 16, 100% | 21 of 21, 100% |
| optative | 21 of 21, 100% | 14 of 15, 93% | 21 of 21, 100% |

The tables above this section include the hortative cells and are superseded by this one (the 129-cell tables).

On the 92 cells all three variants answered without a CLI error: none 73 of 92 (79%), table 90 of 92 (98%), rules 89 of 92 (97%).

## Round 2: rules with grouped irregular stems (2026-12-17)

The Kannada tutor prompt now uses the rules, the 5 example verbs and 15 irregular past stems (13 after round 3, which also dropped ಮೀ and ಎರವಲುಕೊಡು) (read from all 232 pages of Wiktionary's Category:Kannada verbs; see `rules-sources.md`) instead of the 18-verb table. The irregular verbs are grouped by template class, and each group states its shorter forms and 3sg neuter past. ಹೊರಡು (ಹೊರಟ್ಟ) and ಚದರು (ಚದರಿತ) were left out of the list as doubtful: the printed stems look like page typos. The rules plus examples text was 6601 characters in this run (rules alone 2403); the 18-verb table is 16111. After round 3 it is 6618 characters (rules alone 2547). The run above used the round 2 text.

Same 129 cells, claude-sonnet-5, `rules` variant re-run only (none, table and rules round 1 are the rescored numbers above, not re-run):

| | none | table (18 verbs) | rules, round 1 | rules, round 2 |
|---|---|---|---|---|
| all | 101 of 129, 78% | 90 of 95, 95% (3 CLI errors counted wrong) | 124 of 129, 96% | 127 of 129, 98% |
| nonpast | 2 of 22, 9% | 15 of 16, 94% | 22 of 22, 100% | 22 of 22, 100% |
| past | 20 of 22, 91% | 15 of 16, 94% | 18 of 22, 82% | 21 of 22, 95% |
| future | 19 of 22, 86% | 14 of 16, 88% | 22 of 22, 100% | 22 of 22, 100% |
| negative | 18 of 21, 86% | 16 of 16, 100% | 20 of 21, 95% | 20 of 21, 95% |
| imperative | 21 of 21, 100% | 16 of 16, 100% | 21 of 21, 100% | 21 of 21, 100% |
| optative | 21 of 21, 100% | 14 of 15, 93% | 21 of 21, 100% | 21 of 21, 100% |

Both round 2 misses are on ಹೊರಡು, the verb dropped from the list (past 2_polite_pl ಹೊರಡಿದಿರಿ, negative 3pl ಹೊರಡರು). Errors 0; CLI cost $0.9995 (plus $0.048 for the one-cell trial). Log: `runs/2026-12-17T08-37-57-000Z-claude-sonnet-5-rules.jsonl`. Tables that include hortative cells (round 1 and earlier) are superseded by the 129-cell tables.

Run command for the rules variant on the 129-cell sample (the one-cell trial used a temporary sample file with one key):

```
env -u ANTHROPIC_API_KEY npx tsx evals/verb-forms/run-verb-eval.ts --data written-forms-v1.json --variant rules --sample-file sample-v1.json --max-cost 1.5 --concurrency 4
```

## Gemini 3.8 Flash through OpenRouter (2026-12-17)

Same 129 cells, `--model openrouter:google/gemini-3.8-flash`, model defaults (no `reasoning` or `temperature` field), provider Google. Sonnet columns are the round 2 numbers above.

| | none, Gemini | none, Sonnet | rules, Gemini | rules, Sonnet (round 2) |
|---|---|---|---|---|
| correct | 107 of 129, 83% | 101 of 129, 78% | 127 of 129, 98% | 127 of 129, 98% |
| wrong | 22 | 28 | 2 | 2 |
| error | 0 | 0 | 0 | 0 |
| nonpast | 7 of 22, 32% | 2 of 22, 9% | 22 of 22, 100% | 22 of 22, 100% |
| past | 20 of 22, 91% | 20 of 22, 91% | 21 of 22, 95% | 21 of 22, 95% |
| future | 19 of 22, 86% | 19 of 22, 86% | 22 of 22, 100% | 22 of 22, 100% |
| negative | 19 of 21, 90% | 18 of 21, 86% | 20 of 21, 95% | 20 of 21, 95% |
| imperative | 21 of 21, 100% | 21 of 21, 100% | 21 of 21, 100% | 21 of 21, 100% |
| optative | 21 of 21, 100% | 21 of 21, 100% | 21 of 21, 100% | 21 of 21, 100% |
| cost | $0.6821 | $1.18 CLI list price, 150 cells | $0.7053 | $0.9995 CLI list price |

Wrong answers by reading each one:
- none (22): wrong stem 0; wrong ending 20 (15 nonpast cells answered in the future shape, ಸುಡುವೆವು for ಸುಡುತ್ತೇವೆ; ಬಿಡು and ಧರಿಸು future 2sg ಬಿಡುವೆ and ಧರಿಸುವೆ for ಬಿಡುವಿ and ಧರಿಸುವಿ; ಉಜ್ಜು future 3pl_neuter ಉಜ್ಜುವವು for ಉಜ್ಜುವುವು; ಹರಿ negative 2_polite_pl ಹರಿಯಿರಿ for ಹರಿಯರಿ; ಬಾಳು past 3pl_neuter ಬಾಳಿದವು for ಬಾಳಿದುವು); odd source cell 2 (the two ಹೊರಡು cells below); other 0.
- rules (2): both on ಹೊರಡು, odd source cell (the accepted forms rest on the doubtful ಹೊರಟ್ಟ stem and the stem+ು negative): past 2_polite_pl answer ಹೊರಡಿದಿರಿ, accepted ಹೊರಟ್ಟಿರಿ; negative 3pl answer ಹೊರಡರು, accepted ಹೊರಡುರು. Wrong stem 0, wrong ending 0, other 0.

Logs: `runs/2026-12-17T09-08-11-081Z-openrouter-google-gemini-3.8-flash-none.jsonl`, `runs/2026-12-17T09-14-39-258Z-openrouter-google-gemini-3.8-flash-rules.jsonl`. The call was first checked on a 2-cell trial ($0.0105, log not kept). Total spend $1.40.

Files in `runs/`:
- API-key era, not results: `06-08-44` table (4-cell test), `06-08-57` baseline (62 of 120), `06-09-20` table (99 errors, low credit balance).
- First subscription runs on v0 (120 cells): `06-10-05` baseline, `06-14-28` table.
- Stub runs, no model call: `06-21-07-502` and `06-21-15-792` stub-correct table, `06-21-07-845` and `06-21-16-171` stub-wrong table, `07-49-44-023` stub-correct rules, `07-49-44-385` stub-wrong rules.
- Written forms v1 quiz (150-cell sample, hortative included, rescored to 129): `07-50-01` none, `07-55-55` table, `08-06-00` rules.
- Round 2: `08-37-46` rules, one-cell trial; `08-37-57` rules, the 129-cell run.
- Gemini 3.8 Flash through OpenRouter: `09-08-11` none, `09-14-39` rules (129 cells each).
