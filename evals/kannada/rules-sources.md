# Sources for kannada-rules.ts

Source: English Wiktionary inflection-table templates (wikitext, fetched 2026-12-17 with action=raw from https://en.wiktionary.org/w/index.php?title=Template:<name>). There is no Lua module for Kannada; each verb page calls one of these templates, which fill the shared `Template:kn-conj-table` with one suffix per cell. Cell numbers below are the template's parameters: 12-20 nonpast, 21-29 past, 30-38 future, 39-47 negative, 48-56 (not used in the prompt), 57-59 hortative forms, 60 plural imperative, 61-67 optative; 101-105 and 201-205 and 301-305 are the participle and infinitive rows.

Inputs a verb needs (positional template arguments):

| Template | Arguments | Used for |
|---|---|---|
| kn-conj-u | 1 present stem S, 2 past participle, 3 past adjectival stem P | unlisted -u verbs (ಮಾಡು call: ಮಾಡ, ಮಾಡಿ, ಮಾಡಿದ) |
| kn-conj-u-irreg | 1 present stem S, 2 past participle, 3 past adjectival stem P; optional imp-sing, imp-pl | irregular past stem (ಬರು: ಬರ, ಬರು, ಬಂದ, imp-sing=ಬಾ, imp-pl=ಬನ್ನಿ; ಕೊಡು: ಕೊಡ, ಕೊಟ್ಟು, ಕೊಟ್ಟ) |
| kn-conj-hogu-agu | 1 lemma, 2 present stem S, 3 short past stem | ಹೋಗು (ಹೋಗು, ಹೋಗ, ಹೋ), ಆಗು (ಆಗು, ಆಗ, ಆ) |
| kn-conj-e-i-other | 1 lemma, 2 past participle, 3 past adjectival stem P | verbs in -ಎ/-ಇ (ಬರೆ: ಬರೆ, ಬರೆದು, ಬರೆದ; ಕುಡಿ: ಕುಡಿ, ಕುಡಿಯ, ಕುಡಿದ, ಕುಡಿ) |
| kn-conj-isu, kn-conj-koḷḷu | lemma and stem; ಕೊಳ್ಳು wrapper | not in the 18 lemmas; read, not used in the rules text (causative -isu: past on S+ಿದ, same endings) |

The argument calls above were read from each lemma's wikitext (action=raw on the lemma page). The source does not state a test for which template a verb takes beyond the template documentation (below); a verb is regular unless a page calls an irregular template.

## Rules, with their sources

| Rule in the prompt | Source |
|---|---|
| Nonpast endings on S | kn-conj-u cells 12-20; kn-conj-hogu-agu 12-20; kn-conj-e-i-other 12-20 (lemma+ಯ+ending); 2sg ುತ್ತೀಯೆ main, ುತ್ತೀ as alt_pres_aff_2_sg (kn-conj-u, kn-conj-e-i-other); kn-conj-u-irreg cell 13 gives only ುತ್ತೀಯೆ (no alt); kn-conj-hogu-agu cell 13 and kn-conj-koḷḷu cell 13 give only ುತ್ತೀ |
| Future endings on S | kn-conj-u cells 30-38; kn-conj-u-irreg 30-38; kn-conj-hogu-agu 30-38 |
| Future shorter forms 1sg ುವೆ (-ು verbs only), 2sg ುವೆ, 3sg masc ುವ | kn-conj-u cell 31, alt_futu_aff_1_sg, alt_futu_aff_3_masc_sg; kn-conj-e-i-other 31 and alt_futu_aff_3_masc_sg (its alt_futu_aff_1_sg is an artifact, see above); not on irregular or hogu-agu templates |
| Past endings on P | kn-conj-u cells 21-29 (P = argument 3); kn-conj-u-irreg 21-29; kn-conj-hogu-agu 21-29 |
| Past shorter forms 1sg ೆ, 2sg ಿ, 3sg masc P | kn-conj-u alt_past_aff_1_sg, alt_past_aff_2_sg, alt_past_aff_3_masc_sg; kn-conj-e-i-other same |
| 3sg neuter past | kn-conj-u cell 25 (argument 2 + ತು, = S+ಿತು for regular verbs); kn-conj-e-i-other 25 (lemma+ಯಿತು); kn-conj-u-irreg 25 (P+ಿತು); kn-conj-hogu-agu 25 (argument 3 + ಯಿತು) |
| 3pl neuter past | kn-conj-u 29 (P+ುವು); kn-conj-e-i-other 29 (P+ುವು); kn-conj-u-irreg 29 (P+ವು); kn-conj-hogu-agu 29 (argument 3 + ದುವು) |
| Negative endings on S | kn-conj-u cells 39-47; kn-conj-u-irreg, kn-conj-hogu-agu, kn-conj-e-i-other 39-47 |
| Imperative 2sg = lemma, plural S+ಿರಿ | kn-conj-u 104 (S+ು) and 204 (S+ಿರಿ); kn-conj-e-i-other 104 (lemma) and 204 (lemma+ಯಿರಿ) |
| Irregular imperative ಬರು ಬಾ, ಬನ್ನಿ | call `{{kn-conj-u-irreg\|ಬರ\|ಬರು\|ಬಂದ\|imp-sing=ಬಾ\|imp-pl=ಬನ್ನಿ}}` on the ಬರು page; template parameters imp-sing (104), imp-pl (204) |
| Hortative S+ುವೆ, S+ುವಾ, S+ೋಣ | kn-conj-u cells 105 (ುವೆ), 305 (ುವಾ), 205 (ೋಣ); kn-conj-isu 57-59 and alt_impr_1_pl; kn-conj-u-irreg 57, 59, alt_impr_1_pl. Labels from kn-conj-koḷḷu: suihortative, cohortativeI, cohortativeII |
| Optative S+ಲಿ | kn-conj-u 304/61-67; all templates |
| -ು verbs: S = lemma minus ು; -ಎ/-ಇ verbs: S = lemma+ಯ | kn-conj-u argument 1 is the stem without ು; kn-conj-e-i-other builds every present form as lemma+ಯ+ending |
| Regular past stem P = S+ಿದ (-ು verbs), lemma+ದ (-ಎ/-ಇ) | kn-conj-isu cell 22 (S+ಿದೆ) and past_rpart (S+ಿದ); kn-conj-u calls ಮಾಡು (ಮಾಡಿದ), ಏಳು, ಮಾತನಾಡು; kn-conj-e-i-other calls ಬರೆ (ಬರೆದ), ಕುಡಿ (ಕುಡಿದ). The -ಿದ pattern is read from the calls, not stated as a rule in the template text |
| Irregular P: ಬರು ಬಂದ, ಕೊಡು ಕೊಟ್ಟ, ಹೋಗು ಹೋದ, ಆಗು ಆದ | the ಬರು, ಕೊಡು, ಹೋಗು, ಆಗು page calls (hogu-agu argument 3 ಹೋ/ಆ + ದ from cell 21-29) |
| Irregular P: ನಗು ನಕ್ಕ, ಬಿಡು ಬಿಟ್ಟ, ಕೊಳ್ಳು ಕೊಂಡ | Template:kn-conj-u-irreg/documentation examples (ನಗು, ಕೊಡು, ಬಿಡು; ಕೊಳ್ಳು in the usage line); Template:kn-conj-koḷḷu/documentation (ಕೊಂಡ-) |
| "Regular unless listed" | Template:kn-conj-u-irreg/documentation: "irregular native Kannada verbs whose past participle (Stem 2) ends in -u". The source gives no test that predicts irregular stems from the lemma |

## Irregular past stems (read from all 232 pages of Category:Kannada verbs)

Source: wikitext of each page (action=raw, fetched 2026-12-17). The past stem is the template's "past argument": argument 3 of kn-conj-u, kn-conj-u-irreg and kn-conj-e-i-other (cells 21-29 use `{{{3}}}`), and argument 3 + ದ for kn-conj-hogu-agu. A verb is listed when that stem differs from the default rule (S+ಿದ, lemma+ದ). Calls whose past argument equals the present stem, the lemma or a bare stem prefix (known broken use, 66 calls) and calls with no past argument (3) are skipped; kn-conj-isu calls (23) are regular; kn-conj-koḷḷu calls are not read (ಕೊಳ್ಳು ಕೊಂಡ is already listed from its documentation).

Pages read: 232. Pages with a kn-conj call: 171. Irregular verbs found: 17; 13 are listed after round 3 (see below).

| Template | Past argument | Verbs |
|---|---|---|
| kn-conj-u-irreg | argument 3 | ಬರು ಬಂದ, ಕೊಡು ಕೊಟ್ಟ, ನಗು ನಕ್ಕ, ಬಿಡು ಬಿಟ್ಟ, ಎನ್ನು ಎಂದ, ಕಾಣು ಕಂಡ, ಸಿಗು ಸಿಕ್ಕ |
| kn-conj-hogu-agu | argument 3 + ದ | ಹೋಗು ಹೋದ, ಆಗು ಆದ |
| kn-conj-u | argument 3 | ಕೊಲ್ಲು ಕೊಂದ, ಗೆಲ್ಲು ಗೆದ್ದ |
| kn-conj-e-i-other | argument 3 | ಕಲಿ ಕಲಿತ |
| kn-conj-koḷḷu documentation | - | ಕೊಳ್ಳು ಕೊಂಡ |

Left out: ಹೊರಡು ಹೊರಟ್ಟ (kn-conj-u, past argument ಹೊರಟ್ಟ) and ಚದರು ಚದರಿತ (kn-conj-u, past argument ಚದರಿತ). The printed stems look like page typos (ಹೊರಟ, ಚದರಿದ), so the prompt says nothing about these two verbs. Also left out in round 3: ಮೀ ಮಿಂದ (kn-conj-e-i-other; the lemma ends in -ೀ, which the stem rule does not cover) and ಎರವಲುಕೊಡು ಎರವಲುಕೊಟ್ಟ (its call gives the lemma as argument 1, so the template builds S wrongly). Irregular verbs listed: 13 (7 earlier, 6 added).

Groups in the rules text and their template facts: A = kn-conj-u-irreg (cell 25 `past-neut-sng` default P+ಿತು, cell 29 P+ವು, no alt_past or alt_futu cells; kn-conj-koḷḷu wraps it); B = kn-conj-hogu-agu (cell 25 arg3+ಯಿತು, cell 29 arg3+ದುವು, no alt cells); C = kn-conj-u (alt_past and alt_futu cells exist, cell 29 P+ುವು). kn-conj-u ignores arguments 4 and 5, so the 3sg neuter past P+ಿತು for group C comes only from the fifth argument printed in the page's own call (ಕೊಲ್ಲು ಕೊಂದಿತು, ಗೆಲ್ಲು ಗೆದ್ದಿತು), not from a template cell; the rule is kept for these two verbs only; D = kn-conj-e-i-other (alt_past and alt_futu_aff_3_masc_sg cells exist, cell 25 lemma+ಯಿತು, cell 29 P+ುವು; alt_futu_aff_1_sg is `{{{2}}}ಯುವೆ`, a template artifact that prints a past participle plus ಯುವೆ, for example ಕಲಿತುಯುವೆ, so there is no shorter 1sg future for -ಎ/-ಇ verbs). 2sg nonpast: kn-conj-u and kn-conj-e-i-other give ುತ್ತೀಯೆ with alt ುತ್ತೀ; kn-conj-u-irreg gives only ುತ್ತೀಯೆ; kn-conj-hogu-agu and kn-conj-koḷḷu (cell 13) give only ುತ್ತೀ.

## Left out, present in the source

- Modern negative (ಮಾಡುವುದಿಲ್ಲ, ಕೊಳ್ಳಲ್ಲ): kn-conj-koḷḷu `modern_neg`, kn-conj-u-irreg documentation. Not in verb-forms-v0.json, so not tested.
- Participles, infinitives, conditional, the 48-56 forms (kn-conj-u 48-56 ಮಾಡಿಯೇನು, ...; not in verb-forms-v0.json).
- kn-conj-u-irreg cell 37 (3pl human future) prints S+ರು (ಬರರು), which looks like a template error; the data set has no such cell and the prompt uses S+ುವರು.
- Wiktionary's own call for ಕೂರು gives past stem ಕೂರ and for ನೋಡು/ಹೇಳು/ಓದು extra arguments; the data set has no past cells for ಕೂರು and no 3sg neuter past for ನೋಡು/ಹೇಳು/ಓದು.

## Self-check

`evals/kannada/rules-selfcheck.ts` (hand-written code, run with `npx tsx evals/kannada/rules-selfcheck.ts`) applies the rules to the 13 lemmas that have written cells and compares with `verb-forms-v0.json`.
