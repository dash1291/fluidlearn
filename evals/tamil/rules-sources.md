# Sources for tamil-rules.ts

Sources: the Lua module `Module:ta-conj` (https://en.wiktionary.org/wiki/Module:ta-conj, fetched 2026-12-18 with `action=raw`), the documentation `Template:ta-conj-auto/documentation` (class descriptions, parameters, irregular infinitives), and the answer key `written-forms-v1.json`. The module and the template are what every verb page calls (`{{ta-conj-auto|<class>|...}}`). The call arguments of each page (`aff_past_base`, `inf`, `imperat_pl`, ...) were read from the wikitext of the 79 pages in `verbs.txt` (`action=query&prop=revisions`, same day, 1 request per second, generic User-Agent). No rule or form is from model memory.

Names in the module: `inf` = INF, `aff_pres_base` = PRES, `aff_past_base` = PAST, `aff_futu_base` = FUT, `adv_part` = AP; the `suffixes` table holds the per-class suffixes; `agglutinate(stem, suffix, args)` is the sandhi function.

## Bases and class suffixes

| Rule in the text | Source |
|---|---|
| Vowel-initial ending replaces the base's inherent -அ with its vowel sign | `agglutinate` with `delete_final_a`: `consonants[last]` returns `stem .. suffix` after the suffix's first letter is turned into a vowel sign (`vowel_conv`); every ending built on INF, PRES, PAST or FUT passes `delete_final_a` |
| Consonant-initial ending is added unchanged | `agglutinate`, branch "vowel meets consonant boundary" |
| PRES = lemma + கிற (classes 1-5), க்கிற (6, 7); 3pl neuter கின்ற, க்கின்ற | `suffixes[class].present` and `.avai_present`; `aff_pres_avai_base` used for ending 10 only |
| FUT = lemma + வ (1-4), ப (5), ப்ப (6, 7) | `suffixes[class].future` |
| PAST class 1 த, 2 ந்த, 4 ட (with doubling), 5 ட, 6 த்த, 7 ந்த | `suffixes[class].past`; class 4 doubling is the `class == 4` branches of `do_generate_forms` (final -ு dropped, last consonant repeated) |
| -ல் + த = -ன்ற, -ள் + த = -ண்ட | `agglutinate`, branch "lateral assimilation" (default, `assimilate_lateral_to_stop` not set); confirmed by செல் (சென்ற), கொள் (கொண்ட) in the key |
| PAST class 3 = AP + ய; past endings னேன் ... ன on AP | `do_generate_forms`: `class == 3` builds `aff_past_base` from `adv_part` + `suffixes[3].past` and uses `endings_class3` |
| AP (class 3) = INF with -அ replaced by இ | `data.adv_part = agglutinate(data.inf, "இ", delete_final_a)` for class 3 |
| AP for other classes = PAST + உ | `data.adv_part = agglutinate(aff_past_base, "உ", ...)` for `class ~= 3` |
| INF classes 1-5: -ு dropped; ் dropped, doubled after nasal or ல்/ள்; -இ/-ை add ய | `suffixes[1..5].infinitive = "அ"` with `delete_final_u`; `agglutinate` branches "consonant meets vowel" (nasals and laterals are doubled unless `do_not_duplicate_*`) and "vowel meets vowel" (`front_vowels` add ய, `back_vowels` add வ) |
| INF classes 6, 7 = lemma + க்க | `suffixes[6..7].infinitive = "க்க"` |

## Endings

| Rule in the text | Source |
|---|---|
| Endings ஏன் ... அன on PRES, PAST, FUT | `endings` table, applied to `aff_pres`, `aff_past`, `aff_futu` |
| Future 3sg neuter = INF + உம் | `do_generate_forms`, `if i == 6` in the `aff_futu` loop |
| Present 3pl neuter on the கின்ற base | `if i == 10` in the `aff_pres` loop |
| Class 3 past endings | `endings_class3` |
| Negative = INF + வில்லை | `data.aff_neg` |
| Future negative மாட்டேன் ... | `neg_futu_endings`, applied to INF |
| Imperative 2sg = lemma | `data.imperat_sg = args.imperat_sg or base` |
| Imperative 2pl classes 1-4 = INF + உங்கள், classes 5-7 = lemma + உங்கள் (-ு deleted) | `data.imperat_pl`: `class > 4` uses `agglutinate(base, "உங்கள்", delete_final_u)`, otherwise INF with `delete_final_a` |
| Prohibitive INF + ஆதே, ஆதீர்கள் | `data.neg_imperat_sg`, `data.neg_imperat_pl` |
| Adjectival participles: PRES, PAST, INF + உம், INF + ஆத | `pres_adj_part`, `past_adj_part`, `futu_adj_part`, `neg_adj_part` |
| Infinitive, potential, cohortative and their negatives | `data.inf`, `pot`, `cohortative`, `neg_inf`, `neg_pot`, `neg_cohortative` |
| Conditional PAST + ஆல், class 3 AP + னால்; negative INF + ஆவிட்டால் | `data.conditional`, `data.neg_conditional` |
| Negative adverbial participle INF + ஆமல் | `data.neg_adv_part` |
| Gerund lemma + தல் / த்தல்; second gerund INF + அல்; negative INF + ஆமை | `suffixes[class].gerunds`, `data.gerunds` |

## Telling the class

| Rule in the text | Source |
|---|---|
| Past and future markers of each class | the `suffixes` table (above); class 5's ட/ற variants from the page arguments below; descriptions in `Template:ta-conj-auto/documentation`, "Verb Classes" |
| Class 2 and class 7 differ in the future | `suffixes[2].future = "வ"`, `suffixes[7].future = "ப்ப"`, both past `ந்த` |
| Shape cues (-ட/-ற is 7, -ு is 3, ...) | read from the class of each of the 89 entries in `verbs.json`; the table checks them mechanically (`rules-selfcheck.ts`); they are cues, not a rule of the template |
| Intransitive or stative is 2 (or 4), transitive or causative is 6 | the 10 homograph pairs in `README.md`, whose glosses are the page's own |

## Irregular verbs

| Listed in the text | Source |
|---|---|
| வா, தா: all of INF, PRES, PAST, FUT, 2pl imperative, gerund | page call arguments `imperat_pl`, `aff_pres_base`, `aff_pres_avai_base`, `aff_past_base`, `aff_futu_base`, `gerund_2`; INF from `irregular_infinitives` |
| போ: INF, PAST, AP, 2pl imperative | `irregular_infinitives['போ']`; page call `aff_past_base=போன`, `adv_part=போய்`, `imperat_pl=போங்கள்` |
| சொல்: PAST, gerund | page call `aff_past_base=சொன்ன`, `gerund_2=சொல்லுதல்` |
| ஆகு: PRES | page call `aff_pres_base=ஆகிற` (the table's present 3pl neuter is built on the regular கின்ற base, ஆகுகின்றன, and is the one cell dropped from the key) |
| கேள், நில், கல்: INF | `irregular_infinitives` |
| கேள், நில், கல், தின், காண், பூண்: PRES, FUT, PAST, 2pl imperative, gerund | page call arguments of each page (`aff_*_base`, `imperat_pl`, `gerund_2`, `inf`) |
| உண்: gerund, future | page wikitext has two calls, `{{ta-conj-auto\|5\|gerund_2=உண்டல்}}` and `{{ta-conj-auto\|1\|aff_past_base=உண்ட\|aff_futu_base=உண்ணுவ\|gerund_2=உண்டல்}}`; the key merges them (future 1sg உண்பேன் and உண்ணுவேன்) |
| செய், பெய், முயல், பயில் | page call arguments `inf`, `imperat_pl`, `gerund_2` |
| சா, வில், கில், தோல் infinitives | `irregular_infinitives` in the module; the pages are not in the key |

The irregular table is `src/lang-app/reference/tamil-irregular.ts`; `rules-code.ts` applies it, and `rules-code.test.ts` checks that every form in it appears in the text.

The list of same-spelling verb pairs (past 1sg and infinitive of each of the 20 entries, glosses shortened from `verbs.json`) is generated from the key by `evals/tamil/build-pairs.ts` into `src/lang-app/reference/tamil-pairs.ts`; no form is typed by hand.
