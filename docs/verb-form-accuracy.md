# Verb-form accuracy: reference rules in the tutor prompt, and the eval that measures them

The tutor writes target-language verb forms from the model's own knowledge unless its system prompt carries a reference. For Kannada the prompt carries written conjugation rules, five example verbs and a list of irregular past stems, and an eval scores a model's verb forms against source-backed answer keys. This page is how that was built, so it can be repeated for another language.

## Where it is defined

| Concept | File and name |
|---|---|
| Reference text for a language | `src/lang-app/reference/kannada-rules.ts`: `KANNADA_WRITTEN_RULES`, `KANNADA_RULES_EXAMPLE_LEMMAS`, `KANNADA_WRITTEN_EXAMPLES`, `KANNADA_WRITTEN_RULES_AND_EXAMPLES` |
| Which language gets a reference | `verbReferenceFor(language)` in `src/lang-app/reference/kannada-rules.ts`; returns `undefined` for every language but `kannada` |
| Where it enters the prompt | `getSystemPrompt(..., referenceTable)` in `src/lang-app/system-prompt.ts` appends a `## Verb Form Reference` section; `src/app/api/agent/message/route.ts` passes `verbReferenceFor(params.language)` |
| Example-verb rendering | `renderKannadaVerbTable(lemmas)` in `src/lang-app/reference/kannada-verbs.ts`, reading `evals/kannada/verb-forms-v0.json`; it prints spoken and written lines, and `KANNADA_WRITTEN_EXAMPLES` filters out the spoken and hortative ones |
| Where each rule comes from | `evals/kannada/rules-sources.md` (template name and cell, or the page's own call argument) |
| Answer key, 18 verbs, spoken and written | `evals/kannada/verb-forms-v0.json`; provenance in `evals/kannada/source-README.md`; unreadable cells in `evals/kannada/unreadable.json` |
| Answer key, 78 more verbs, written only | `evals/kannada/written-forms-v1.json` |
| Quiz runner | `evals/kannada/run-verb-eval.ts` (flags and run commands in `evals/kannada/README.md`) |
| Scorer | `scoreAnswer` in `evals/kannada/score.ts`; tests in `evals/kannada/score.test.ts` |
| Rule self-check against the answer key | `evals/kannada/rules-selfcheck.ts` |
| Fixed samples | `evals/kannada/split.json` (table/held-out lemmas, used only for runs on `verb-forms-v0.json`), `evals/kannada/sample-v1.json` (129 cell keys for runs with `--data written-forms-v1.json`, written by `--spread-sample` and read back with `--sample-file`) |
| Results and run logs | `evals/kannada/README.md`, `evals/kannada/runs/*.jsonl` |

## The rules

- **Answer keys come from a published source, never from a model.** A model-written key grades models against a model's guesses and lets shared mistakes pass. Each cell records its source page and row/column.
- **Written register only** (decided 2026-12-17). The goal is the standard language; spoken forms vary by dialect. Spoken cells in `verb-forms-v0.json` stay as data but nothing is tuned for them.
- **Rules plus a few example verbs, not a table per verb** (decided 2026-12-17). A per-verb table grows the prompt with every verb; rules apply to any verb. On written forms of 78 verbs the prompt never shows, Sonnet 5 scored 127 of 129 with the rules against 101 of 129 with no reference (`evals/kannada/README.md`).
- **Every rule cites its source.** Rules come from the cells of Wiktionary's conjugation templates, or from a page's own template-call arguments where the template ignores them; `rules-sources.md` names which.
- **Irregular verbs are listed, not predicted.** The source gives no test for an irregular past stem, so the rules say a verb takes the default unless listed, and the list comes from each verb page's template call.
- **Only the target language's prompt changes.** Every other language's system prompt stays byte-identical; `src/lang-app/system-prompt.test.ts` checks this with Tamil as the control, so giving Tamil a reference means moving the control to another language.
- **The scorer is exact match after cleanup** (Unicode NFC, spaces and trailing punctuation removed). Short and long 1st/3rd-person endings count as the same answer (decided 2026-12-17), except when the short form is exactly another person's accepted form for the same verb, tense and register.
- **A cell the source does not label is dropped, not guessed.** The hortative forms have no person in the source, so they are not in `written-forms-v1.json` and carry no person in the prompt.
- **Test verbs never appear in the prompt.** Example verbs come from `verb-forms-v0.json`; the quiz on the rules uses `written-forms-v1.json`, which shares no lemma with it.
- **Model calls go through `claude -p`** with `ANTHROPIC_API_KEY`, `ANTHROPIC_OAUTH_TOKEN` and `ANTHROPIC_AUTH_TOKEN` removed from the child environment, so they run on the CLI login.

## Pitfalls

- **Wiktionary template output is often broken.** Seen in Kannada tables: doubled vowel signs (ಕೇಳುುತ್ತೇನೆ), unrendered `{{{n}}}` placeholders, a past row printed in the negative's bare-stem shape, a 3sg neuter past of bare stem + ತು (ಕೇಳತು) because `kn-conj-u` ignores the page's 5th argument, an optative of stem + ುಲಿ, future forms ending ದುಯುವೆ or ಯಯುವೆ, tables built on the wrong stem (ಹೊಡೆ on ಹೊಡಯ-, ಹಚ್ಚು on ಹೆಚ್ಚ-), and a stem that looks like a page typo (ಹೊರಟ್ಟ). Instead: filter by general shape rules (form starts with the lemma stem or a consistent suppletive past stem; past stem agrees across persons; no form equal to another tense's form for the same person), record every dropped cell with its reason, and have a separate verifier recheck random cells against the live page and every past row against the page's template call.
- **A template can ignore arguments the page passes.** Do not cite the template for a form it does not produce; cite the page's call argument, as `rules-sources.md` does for group C.
- **One question with two answers.** Normalising person labels can make two cells ask the same question. Instead: check that `(lemma, tense, person_detail, register)` never repeats; merge such cells into one that accepts both forms.
- **Equivalence rules can accept a different person's form.** Dropping a final -ನು made a 2sg form pass for 1sg. Instead: pass the other cells' forms to `scoreAnswer`, and test both the collision and the still-allowed case.
- **A slash-joined answer is scored wrong.** A model answering "ಹಾರುವೆ/ಹಾರುವಿ" fails exact match. Read wrong answers by hand before trusting a score.
- **A score below 100% is a lower bound.** Some misses are the source's error or an unlisted variant. Sort every wrong answer into wrong stem, wrong ending, odd source cell or other before acting on it.
- **`--max-cost` is per run.** Three variants at `--max-cost 1.2` overran a $3 total. Set each run's limit from the total.
- **An API key in the environment bills the API.** Run with `env -u ANTHROPIC_API_KEY` as the README shows; the script also strips the variables for `claude -p`.
- **If `npx tsx` hangs**, run `./node_modules/.bin/tsx` instead. `run-verb-eval.ts` cannot import `src/lang-app/models.ts` under tsx, so its pricing constants are written in the script.
- **The heading text in `getSystemPrompt` is shared.** It says "use these written forms"; a language whose reference covers something else needs that sentence revisited.

## How to extend it: another language

Done for Kannada on branch `feat/kannada-verb-evals` (commits 7df268b and 56d331c).

1. **Sources.** Check English Wiktionary for `Category:<Language> verbs` and the conjugation templates its verb pages call (read one page with `action=raw` to find the template name). Note which register the tables give. If there are none, find a grammar with full paradigm tables.
2. **Answer key.** Write `evals/<language>/` JSON in the `VerbForm` shape (`lemma`, `gloss`, `tense`, `person`, `person_detail`, `register`, `native`, plus `roman`, `source`, `confidence`, `note` as in `verb-forms-v0.json`). Fill only what the source prints; record dropped cells and why. Keep two disjoint sets: a small one the example verbs come from, and a larger test set of other verbs.
3. **Verify the key.** A fresh agent rechecks random cells against the live source and searches for broken shapes (see Pitfalls) before any model is scored.
4. **Rules.** Read the conjugation templates' cells and write the stem rules, the endings per tense and person, and the irregular stems from the verb pages' calls. Cite each in a `rules-sources.md`. Pick about five example verbs that cover the template classes.
5. **Self-check.** Write a check like `rules-selfcheck.ts` that applies the rules as written to the small set's stems and compares with the key; every mismatch is a missing or wrong rule. The Kannada one has its rules and endings written into the script, so a new language needs its own script, not a flag.
6. **Quiz.** `run-verb-eval.ts` and `score.ts` are Kannada-specific in these places: the imports of `kannada-verbs` (including the `VerbForm` type) and `kannada-rules`, the `KANNADA_LEMMAS` fallback, the default data files `verb-forms-v0.json` and `split.json`, the two registers hard-coded in the question wording (`buildUserPrompt`) and in the sampling loops (`sampleCells` and the split sampler), the Kannada wrong answer in the stub, and the fact that `--data`, `--sample-file` and the `runs/` log folder all resolve against the script's own folder (so a copy of the script belongs in the new language's folder), `getSystemPrompt('kannada', 'Kannada', ...)`, the "Kannada script" wording in the question and JSON schema, and the ending equivalence in `canonical()`, which is written in Kannada characters. The new language needs its own equivalence rule, or none; the guard that passes other cells' forms to `scoreAnswer` is language-neutral. Generalise those, then run `none` and `rules` with `--data` and `--sample-file` (adding `--spread-sample N` writes that file when it does not exist yet, so every later run asks the same cells), and read every wrong answer.
7. **Wire it.** Add the language's reference module and make `verbReferenceFor` return it for that language (move `verbReferenceFor` out of `kannada-rules.ts` into a language-neutral module once there are two, and update the import in `route.ts`). `kannada-verbs.ts` imports `evals/kannada/verb-forms-v0.json` directly and holds `VerbForm`, `KANNADA_LEMMAS` and `renderKannadaVerbTable`; the new language needs its own, or a version that takes the data file. Extend `system-prompt.test.ts` so the new language gets its reference and the others stay unchanged.
8. **Verify the change.** A fresh agent recomputes every score from the run logs, checks each rule against the template cells, and diffs the other languages' prompts against the base commit.
