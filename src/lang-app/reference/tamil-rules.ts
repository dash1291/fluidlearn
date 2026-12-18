import { TAMIL_WRITTEN_EXAMPLES } from './tamil-examples'

export const TAMIL_RULES_EXAMPLE_LEMMAS: string[] = ['செய்', 'வா', 'போ', 'சாப்பிடு', 'கொடு']

export const TAMIL_WRITTEN_RULES = `Written Tamil verb forms (standard written register only; spoken forms differ).
The lemma is the 2sg imperative. Every form is a base plus an ending. Bases are built from the lemma by the verb's class (1 to 7): INF (infinitive), PRES (present), PAST (past), FUT (future) and, for class 3, AP (adverbial participle). A base ends in a consonant letter with its inherent -அ (செய்ய, செய்கிற). An ending that begins with a vowel letter replaces that -அ with its vowel sign (செய்கிற + ஏன் = செய்கிறேன், செய்ய + ஆதே = செய்யாதே, செய்ய + உம் = செய்யும், செய்த + அது = செய்தது; அ adds no sign); an ending that begins with a consonant is added unchanged (செய்ய + வில்லை = செய்யவில்லை).

Bases by class
- INF, classes 1-5: a lemma in -ு drops it (சாப்பிடு -> சாப்பிட); a lemma in a consonant with ் drops the ், except after a nasal or ல்/ள், where that consonant is doubled (சொல் -> சொல்ல, உண் -> உண்ண); a lemma in -இ or -ை adds ய.
- INF, classes 6 and 7: lemma + க்க (கொடு -> கொடுக்க).
- PRES: lemma + கிற (classes 1-5), lemma + க்கிற (6, 7). The present 3pl neuter uses கின்ற or க்கின்ற in place of கிற or க்கிற (also on the irregular PRES below: வருகின்ற, தருகின்ற, கேட்கின்ற, நிற்கின்ற, கற்கின்ற, தின்கின்ற).
- PAST: class 1 lemma + த (-ல் + த becomes -ன்ற, -ள் + த becomes -ண்ட); class 2 lemma + ந்த; class 3 AP + ய; class 4 drop -ு and double the final consonant (சாப்பிடு -> சாப்பிட்ட); class 5 lemma + ட; class 6 lemma + த்த (கொடு -> கொடுத்த); class 7 lemma + ந்த.
- FUT: lemma + வ (classes 1-4), lemma + ப (5), lemma + ப்ப (6, 7).
- AP (class 3): INF with its -அ replaced by இ.

Endings, persons in this order: 1sg, 2sg, 3sg masc, 3sg fem, 3sg honorific, 3sg neuter, 1pl, 2pl and polite singular, 3pl human, 3pl neuter
- Present on PRES, past on PAST (not class 3), future on FUT: ஏன், ஆய், ஆன், ஆள், ஆர், அது, ஓம், ஈர்கள், ஆர்கள், அன. Future 3sg neuter is INF + உம்.
- Past of class 3 on AP: னேன், னாய், னான், னாள், னார், யது, னோம், னீர்கள், னார்கள், ன. A class 3 verb with an irregular PAST below takes the ordinary past endings, and PAST + ஆல் in the conditional.
- Negative (one form for every person): INF + வில்லை.
- Future negative on INF: மாட்டேன், மாட்டாய், மாட்டான், மாட்டாள், மாட்டார், ஆது, மாட்டோம், மாட்டீர்கள், மாட்டார்கள், ஆ.
- Imperative: 2sg = lemma. 2pl: classes 1-4 INF + உங்கள் (செய்யுங்கள்); classes 5-7 the lemma with ுங்கள் for its final -ு or ் (கொடு -> கொடுங்கள்); after a nasal or ல்/ள் that consonant is doubled, a lemma in -இ/-ை adds ய first, a lemma in -அ adds வ first.
- Prohibitive: INF + ஆதே (2sg), INF + ஆதீர்கள் (2pl).
- Adjectival participle: present PRES, past PAST, future INF + உம், negative INF + ஆத.
- Infinitive INF, negative INF + ஆமல் இருக்க. Potential INF + லாம், negative INF + ஆமல் இருக்கலாம். Cohortative INF + ட்டும், negative INF + ஆமல் இருக்கட்டும்.
- Conditional PAST + ஆல் (class 3: AP + னால்), negative INF + ஆவிட்டால். Adverbial participle PAST + உ (சாப்பிட்டு), class 3 AP; negative INF + ஆமல்.
- Gerund: lemma + தல் (classes 1-5, with the same change of -ல்/-ள் as in PAST), lemma + த்தல் (6, 7); second gerund INF + அல்; negative gerund INF + ஆமை.

Telling the class
- The verb's own past and future give it: past -த (-ன்ற or -ண்ட after -ல்/-ள்) and future -வ is class 1; -ந்த and -வ class 2; -ின- (AP followed by ன) and -வ class 3; doubled -ட்ட or -ற்ற and -வ class 4; -ட, -ன்ற, -ற்ற or -ட்ட and -ப class 5; -த்த and -ப்ப class 6; -ந்த and -ப்ப class 7. Class 2 and class 7 differ only in the future.
- By shape: a lemma in -ட or -ற without a vowel sign is class 7; in -ு class 3, except -டு or -று after a short syllable (சாப்பிடு), which is class 4 or 6 (கொடு is 6); in -இ or -ை class 2 or 6; in -ா class 2 or 3; in -ய் class 1 or 2; in -ல் or -ள் class 1, 3 or 5; in -ண் or -ன் class 5; in -ர் or -ழ் class 2 or 6. A few verbs break these shapes.
- Two verbs with one spelling: the intransitive or stative one is class 2 (or 4), the transitive or causative one class 6.

Irregular verbs (every form not listed follows the class)
- Class 2, வா and தா: INF வர, தர; PRES வருகிற, தருகிற; PAST வந்த, தந்த; FUT வருவ, தருவ; 2pl imperative வாருங்கள், தாருங்கள்; gerund வருதல், தருதல்.
- Class 3, போ: INF போக; PAST போன (போனேன், போனது, போனன, போனால்); AP போய்; 2pl imperative போங்கள். சொல்: PAST சொன்ன (சொன்னேன்), gerund சொல்லுதல். ஆகு: PRES ஆகிற.
- Class 5 verbs not listed here take the class rules. கேள்: INF கேட்க, PRES கேட்கிற, FUT கேட்ப, PAST கேட்ட, 2pl imperative கேளுங்கள், gerund கேட்டல். நில்: INF நிற்க, PRES நிற்கிற, FUT நிற்ப, PAST நின்ற, gerund நிற்றல். கல்: INF கற்க, PRES கற்கிற, FUT கற்ப, PAST கற்ற, gerund கற்றல். தின்: PRES தின்கிற, FUT தின்ப, PAST தின்ற, gerund தின்றல். காண்: INF காண, PAST கண்ட, 2pl imperative காணுங்கள், gerund காணுதல். பூண்: INF பூண, 2pl imperative பூணுங்கள், gerund பூண்டல். உண்: gerund உண்டல்; the page has a class 5 and a class 1 table, so the future is உண்பேன் or உண்ணுவேன் (class 1: PAST உண்ட, FUT உண்ணுவ).
- Class 1: செய் INF செய்ய, 2pl imperative செய்யுங்கள்; பெய் INF பெய்ய; முயல் INF முயல; பயில் INF பயில, gerund பயிறல்.
- Other irregular infinitives in the template: சா சாக, வில் விற்க, கில் கிற்க, தோல் தோற்க.`

export const TAMIL_WRITTEN_RULES_AND_EXAMPLES = `${TAMIL_WRITTEN_RULES}\n\nExample verbs, full written forms (persons in the order above)\n${TAMIL_WRITTEN_EXAMPLES}`
