# Tamil written-forms answer key

`written-forms-v1.json` is the answer key for Tamil verb forms: 89 verb entries (79 pages), 8454 cells, written (standard) register only, read from the conjugation tables English Wiktionary prints. No cell comes from model knowledge. Spoken forms are out of scope (same scope as Kannada, accepted 2026-12-18). One set of verbs serves both the rules self-check and the final eval; there is no separate small table set. Source, method and rebuild steps are in `source-README.md`.

## Files

| File | What |
|---|---|
| `written-forms-v1.json` | the key; same fields as `evals/kannada/written-forms-v1.json`, plus `source.revision_id` and `source.template`; cells of homograph verbs also carry `headword` |
| `verbs.json` | the 89 verb entries: gloss, template class as the page gives it, revision id, tables on the page and tables used |
| `dropped.json` | every cell removed, with its rule |
| `drop-rules.json` | the rule names and their definitions |
| `unreadable.json` | pages whose table could not be read (empty: all 79 pages have a readable table) |
| `examples-v1.json` | the 5 example verbs for the rules prompt |
| `sample-v1.json` | 150 cell keys for the final eval, none from the example verbs |
| `check-key.ts` | offline structural check |
| `build-sample.ts` | writes `sample-v1.json` with `sampleSpread` from `evals/verb-forms/run-verb-eval.ts` |
| `scripts/` | fetch, parse, build and live re-check (Python 3, standard library only) |
| `verbs.txt` | the verb list the build reads |
| `rules-sources.md` | the source of each rule and irregular in `src/lang-app/reference/tamil-rules.ts` |
| `rules-code.ts`, `rules-code.test.ts` | the rules as code, and its tests |
| `rules-selfcheck.ts` | runs the rules against every covered key cell and checks the example forms in the rules text |
| `class-cues.ts` | the shape cues for the class, as code |
| `example-rows.ts`, `build-examples.ts` | the rows of the example verbs, and the script that writes `src/lang-app/reference/tamil-examples.ts` from the key |

## Cell shape

`lemma` (the verb entry id: the headword, or `headword:class` for the 10 homograph verbs), `headword` (only on homograph cells), `gloss` (the first definition of the entry's section on the page), `tense`, `person`, `person_detail` (same value), `register` (`written`), `native` (list of accepted forms, NFC), `roman` (Wiktionary's transliteration, parallel to `native`), `source` (name, page URL, `revision_id`, `template` = the verb's `ta-conj` call as `name|class`, row and column), `confidence` (`read`, `inferred`, `conflict`), `note`. Key format for samples: `lemma|tense|person_detail|register`.

Confidence: 8444 `read`, 10 `conflict`, 0 `inferred`. The 10 conflict cells are future-tense cells of உண், whose page has two tables under one section (class 5 and class 1) that print different future forms; both forms are in `native`.

## Tenses, moods and persons the tables carry

Finite forms (10 persons each): `present`, `past`, `future`, `imperative` (2sg and 2pl_polite only), `negative` (the past/present negative, one form for every person), `future_negative`, `prohibitive` (2sg and 2pl_polite only). Persons: `1sg`, `2sg`, `3sg_masc`, `3sg_fem`, `3sg_honorific`, `3sg_neuter`, `1pl`, `2pl_polite` (the table labels it "2p pl. (polite sg.)"), `3pl_epicene`, `3pl_neuter`.

Non-finite forms: `nonfinite_present`, `nonfinite_past`, `nonfinite_future`, `nonfinite_negative`, each with `adjectival_participle` and six `verbal_noun_*` rows. Other rows: `infinitive`, `potential`, `cohortative`, `conditional`, `adverbial_participle` (each `plain` and `negative`) and `gerund` (`plain`, `plain_2`, `negative`).

## Verbs and classes

Pool: Category:Tamil verbs has 1522 pages; 1438 call a `ta-conj` template, 84 do not and have no table. First-template classes in the pool: 3 (573), 6 (358), 2 (243), 1 (80), 4 (77), 7 (40), 5 (28), plus a few pages with the manual `ta-conj` and one `ta-conj-table-2`. The 79 verbs were chosen by hand for everyday meaning, spread over all seven classes; Wiktionary gives no frequency. All 20 verbs named in the spec have a table and are in the set. Class is the first argument of the page's `ta-conj-auto` call (`பெறு` uses the manual `ta-conj` call, class 4).

| Class | Verbs |
|---|---|
| 1 (9) | செய் அழு கொள் கொல் வெல் செல் பயில் முயல் பெய் |
| 2 (14) | வா உட்கார் தா அறி அமர் எறி சேர் புரி முடி விழு தெரி வாழ் ஓய் நுழை |
| 3 (18) | போ சொல் எழுது தூங்கு வாங்கு ஓடு ஆகு ஆடு பாடு அனுப்பு கட்டு தேடு நம்பு பேசு நீந்து திரும்பு தள்ளு தங்கு |
| 4 (10) | சாப்பிடு இடு கெடு சுடு தொடு படு போடு விடு பெறு நடு |
| 5 (6) | கேள் நில் தின் காண் பூண் கல் |
| 5 and 1 (1) | உண் (two tables under one section, merged) |
| 6 (14) | கொடு எடு பார் படி சிரி குடி வை அழை இழு சமை நினை பிடி குளி குதி |
| 7 (7) | இரு நட திற பற மற கிட கட |

11 pages print a second conjugation table. On 10 of them (`அமர்` `சேர்` `முடி` `தெரி` `நுழை` `கெடு` `படு` `விடு` `படி` `வை`) the second table sits under a second etymology or verb section, and each section is its own verb entry with its own class and gloss. The entry id is `headword:class` (`படு:4` strike, `படு:6` lie down), used wherever the key uses the lemma, and every cell of the entry also has `headword` (`படு`); the eval question shows the headword and the gloss. The two classes on each page differ, so the class is enough to tell the entries apart. The pairs:

| Headword | Entry 1 | Entry 2 |
|---|---|---|
| அமர் | `அமர்:2` to settle, sit, agree (the table sits under a second heading, "to wish, desire"; see `source-README.md`) | `அமர்:6` to be in strife |
| சேர் | `சேர்:2` (intransitive) to become united, incorporated; to join together | `சேர்:6` (transitive) to join, combine, unite |
| முடி | `முடி:2` (intransitive) to end, to conclude, to be complete | `முடி:6` to end, finish, complete, terminate |
| தெரி | `தெரி:2` (intransitive) to be seen, perceived ... to be known | `தெரி:6` to make evident; tell, declare, inform |
| நுழை | `நுழை:2` (intransitive) to enter | `நுழை:6` to put, insert; interpolate |
| கெடு | `கெடு:4` to be ruined, spoiled, damaged ... | `கெடு:6` to ruin, spoil, damage ... |
| படு | `படு:4` to strike, land on, fall on ... | `படு:6` to lie, lie down |
| விடு | `விடு:4` (transitive) to let go | `விடு:6` (transitive) to send away, despatch |
| படி | `படி:6` to read, recite, chant | `படி:2` to settle (as dust or sediment); to subside |
| வை | `வை:6` (transitive) to put, place, lay, set, keep, deposit | `வை:1` to scold, blame, revile, abuse |

On `உண்` the two tables sit under the same section, so they stay one verb entry and the two tables are merged. Verb entries: 79 pages give 89 entries (10 pages give two).

## Cells per tense

| Tense | Cells |
|---|---|
| present | 889 |
| past | 890 |
| future | 890 |
| negative | 890 |
| future_negative | 890 |
| imperative | 178 |
| prohibitive | 178 |
| nonfinite_present | 623 |
| nonfinite_past | 623 |
| nonfinite_future | 623 |
| nonfinite_negative | 623 |
| infinitive | 178 |
| potential | 178 |
| cohortative | 178 |
| conditional | 178 |
| adverbial_participle | 178 |
| gerund | 267 |

## Drop rules

All mechanical, on the printed forms, applied in `scripts/build.py`. A cell with several printed forms and one bad form keeps the good forms (`other_forms_kept` in `dropped.json`). Every dropped cell is in `dropped.json` with its rule (1 cell).

| Rule | Test | Cells dropped |
|---|---|---|
| `unrendered-or-non-tamil` | form is empty or has a character outside the Tamil block and space | 0 |
| `doubled-vowel-sign` | two dependent vowel signs, or a virama then a vowel sign, in a row after NFC | 0 |
| `person-ending` | present, past, future or future negative form lacks its person's ending | 0 |
| `stem-mismatch` | stem (form minus person ending) differs from the stem most persons of that verb and tense share; present 3sg_neuter and 3pl_neuter are checked against it too | 1 |
| `wrong-headword` | finite form does not start with the headword's first letter | 0 |
| `equals-other-tense` | one person has the same form in two of present, past, future, future_negative | 0 |
| `verbal-noun-shape` | verbal noun is not the same tense's adjectival participle plus the suffix | 0 |

The Kannada tables needed many drops (unrendered placeholders, doubled vowel signs, rows in another row's shape, tables on the wrong stem). The Tamil tables are generated from a few stems per verb and none of those faults showed up in the 79 pages (89 verb entries): the checks above found one cell. The one drop is `ஆகு` present 3pl_neuter `ஆகுகின்றன`, whose stem (`ஆகு`) differs from the stem every other present form of the verb uses (`ஆ`).

Not dropped although they look odd: past forms of class 3 verbs use `-இன-` for persons and `-இய` for the 3sg neuter (`எழுதினேன்`, `எழுதியது`), and 3pl neuter past is `-இன` (`எழுதின`). They are printed that way on every class 3 page.

## Example verbs and the sample

Example verbs for the rules prompt (`examples-v1.json`): செய் (class 1), வா (2), போ (3), சாப்பிடு (4), கொடு (6). One verb from each of classes 1, 2, 3, 4 and 6; classes 5 and 7 have no example, and the rules text has to carry them.

`sample-v1.json`: 150 cells from the 84 verb entries that are not an example verb, seed 5 (the first seed from 1 up that has a cell from each of the 20 homograph entries; 45 sample cells are from homograph entries), no `verbal_noun_*` row (the participial nouns such as `போகிறவன்` are not asked; the key keeps them),  round robin over the 17 tenses above, at most 3 cells per verb, `sampleSpread` from `evals/verb-forms/run-verb-eval.ts` on the key without the example verbs. The round robin covers non-finite and other rows as well as finite tenses, so about 9 cells per tense; restrict the tenses in `build-sample.ts` if the tutor prompt only covers finite forms.

## The rules in the tutor prompt

`src/lang-app/reference/tamil-rules.ts` holds the reference text; `verbReferenceFor('tamil')` returns it, so the tutor receives it as it does for Kannada. It has the bases and endings per class, how to tell the class, the irregular verbs (`tamil-irregular.ts`) and the 5 example verbs in full (`tamil-examples.ts`, generated from the key). It covers every tense value of the quiz (all rows except `verbal_noun_*`). Written forms only. Sources: `rules-sources.md`. Length: 6375 characters of rules, 11939 with the examples (Kannada: 6618); the examples are 5499 of those.

`npx tsx evals/tamil/rules-selfcheck.ts` applies the rules as code to the class of each entry and compares with the key: 6318 of 6318 covered cells agree, per tense and class in the output. The first run disagreed on 6 cells, which led to two rule fixes (the 2pl imperative of class 5-7 verbs doubles a nasal or ல்/ள், and the class 3 adverbial participle comes from the infinitive even when PAST is irregular); no irregular was added after the run, the irregular list was read from the pages' call arguments beforehand. The self-check also checks the 310 example forms in the rules text against the key (0 differ). The shape cues for the class put 26 of 89 entries in one right class and keep the right class among the candidates for 83; the other 58 have 2 or 3 candidates (2 or 6, 4 or 6, 1/3/5) that only the verb's own past and future, or its meaning, decide, so that part cannot be checked mechanically.

The irregular list names 11 verbs that are also in `sample-v1.json` (சொல், ஆகு, கேள், நில், கல், தின், காண், பூண், உண், பெய், முயல்) with the forms that break their class, as the Kannada list does; a quiz score on those verbs measures the list as much as the rules.

The rules text also lists the 10 same-spelling verb pairs (`tamil-pairs.ts`, from `build-pairs.ts`). All 10 pairs are quiz-sample verbs, so a score on those cells is a test on verbs the prompt has seen. `sample-pairs-misses.json` holds the 10 same-spelling cells that `sample-v1.json` missed before the list; the rerun on them scored 10 of 10 (`runs/2026-12-18T15-07-44-555Z-openrouter-google-gemini-3.8-flash-rules.jsonl`). The self-check also compares the 40 pair forms with the key.

## What the tables lack

- No separate 1pl exclusive and inclusive forms (`நாம்` and `நாங்கள்` share one cell).
- No separate 2sg honorific: `2pl_polite` is the polite singular and the plural.
- Imperative and prohibitive only for 2sg and 2pl_polite; no 3rd-person imperative, no polite singular imperative other than the plural form.
- No perfect, continuous or other compound tenses; no spoken forms.
- Negative is a single form for every person; the person-marked negatives are in `future_negative`.

## Rebuild

```
python3 evals/tamil/scripts/list_pool.py     # category members, classes, revision ids (cached)
python3 evals/tamil/scripts/fetch_pages.py   # parse output for each verb in verbs.txt (cached)
python3 evals/tamil/scripts/build.py         # key, verbs.json, dropped.json, unreadable.json, drop-rules.json
npx tsx evals/tamil/build-sample.ts          # sample-v1.json
npx tsx evals/tamil/check-key.ts             # structural check, offline
python3 evals/tamil/scripts/verify_live.py 15 1   # re-fetch 15 random kept cells live and compare
```

The cache is `evals/tamil/.cache/` (gitignored). A rerun with the cache present makes no requests; delete it to refetch. Requests wait 1.05 s between calls and back off on 429 or 503.

## Results

Gemini 3.8 Flash through OpenRouter, `sample-v1.json` (150 cells), counted from the logs:

| Variant | Log | Correct |
|---|---|---|
| no reference | `runs/2026-12-18T14-26-01-295Z-openrouter-google-gemini-3.8-flash-none.jsonl` | 101 of 150 (67%) |
| rules | `runs/2026-12-18T14-31-29-567Z-openrouter-google-gemini-3.8-flash-rules.jsonl` | 138 of 150 (92%) |
| rules, `sample-pairs-misses.json` after the pair list | `runs/2026-12-18T15-07-44-555Z-openrouter-google-gemini-3.8-flash-rules.jsonl` | 10 of 10 |

The 12 misses of the rules run are 10 same-spelling cells (the cells in `sample-pairs-misses.json`) and 2 gerund `plain_2` cells (`நுழை:6`, `பிடி`). The third run is a test on verbs the prompt lists.
