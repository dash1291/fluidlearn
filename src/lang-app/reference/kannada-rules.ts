import { renderKannadaVerbTable } from './kannada-verbs'

export const KANNADA_RULES_EXAMPLE_LEMMAS: string[] = ['ಮಾಡು', 'ಕೊಡು', 'ಬರು', 'ಹೋಗು', 'ಕುಡಿ']

export const KANNADA_WRITTEN_RULES = `Written Kannada verb forms (written register only; spoken forms differ).
Every form is a stem plus an ending written directly after it (ಮಾಡ + ುತ್ತೇನೆ = ಮಾಡುತ್ತೇನೆ). Two stems are needed: the present stem S and the past stem P.

Present stem S
- Verb ends in -ು: S = the lemma without the final ು (ಮಾಡು -> ಮಾಡ, ಬರು -> ಬರ, ಹೋಗು -> ಹೋಗ).
- Verb ends in -ಎ or -ಇ (ಬರೆ, ಕುಡಿ): S = the lemma + ಯ (ಬರೆಯ, ಕುಡಿಯ).

Past stem P (a verb takes the default rule unless it is listed under Irregular)
- Unlisted -ು verbs: P = S + ಿದ (ಮಾಡ -> ಮಾಡಿದ, ಹೇಳ -> ಹೇಳಿದ).
- Unlisted -ಎ/-ಇ verbs: P = lemma + ದ (ಬರೆ -> ಬರೆದ, ಕುಡಿ -> ಕುಡಿದ).
- Irregular, group A (ends -ು): ಬರು -> ಬಂದ, ಕೊಡು -> ಕೊಟ್ಟ, ನಗು -> ನಕ್ಕ, ಬಿಡು -> ಬಿಟ್ಟ, ಕೊಳ್ಳು -> ಕೊಂಡ, ಎನ್ನು -> ಎಂದ, ಕಾಣು -> ಕಂಡ, ಸಿಗು -> ಸಿಕ್ಕ
- Irregular, group B: ಹೋಗು -> ಹೋದ, ಆಗು -> ಆದ
- Irregular, group C (ends -ು): ಕೊಲ್ಲು -> ಕೊಂದ, ಗೆಲ್ಲು -> ಗೆದ್ದ
- Irregular, group D (ends -ಇ): ಕಲಿ -> ಕಲಿತ

Endings (person order: 1sg, 2sg, 3sg masc, 3sg fem, 3sg neuter, 1pl, 2pl and polite, 3pl human, 3pl neuter)
- Nonpast, on S: ುತ್ತೇನೆ, ುತ್ತೀಯೆ (also ುತ್ತೀ), ುತ್ತಾನೆ, ುತ್ತಾಳೆ, ುತ್ತದೆ, ುತ್ತೇವೆ, ುತ್ತೀರಿ, ುತ್ತಾರೆ, ುತ್ತವೆ
- Future, on S: ುವೆನು, ುವಿ, ುವನು, ುವಳು, ುವುದು, ುವೆವು, ುವಿರಿ, ುವರು, ುವುವು
- Past, on P: 1sg ೆನು, 2sg ೆ, 3sg masc ನು, 3sg fem ಳು, 3sg neuter (below), 1pl ೆವು, 2pl and polite ಿರಿ, 3pl human ರು, 3pl neuter (below)
- Negative, on S: ೆನು, ೆ, ನು, ಳು, ದು, ೆವು, ರಿ, ರು, ವು
- Imperative: 2sg = the lemma; polite and plural = S + ಿರಿ
- Hortative forms: S + ುವೆ, S + ುವಾ, S + ೋಣ
- Optative (all 3rd persons): S + ಲಿ

Past forms that depend on the verb
- 3sg neuter and 3pl neuter past:
  - unlisted -ು verbs: S + ಿತು (ಮಾಡಿತು); P + ುವು (ಮಾಡಿದುವು)
  - unlisted -ಎ/-ಇ verbs: lemma + ಯಿತು (ಬರೆಯಿತು); P + ುವು (ಬರೆದುವು)
  - group A: P + ಿತು (ಕೊಟ್ಟಿತು, ಬಂದಿತು); P + ವು (ಕೊಟ್ಟವು, ಬಂದವು)
  - group B: ಹೋಯಿತು, ಆಯಿತು; P + ುವು (ಹೋದುವು, ಆದುವು)
  - group C: P + ಿತು (ಕೊಂದಿತು, ಗೆದ್ದಿತು); P + ುವು (ಕೊಂದುವು)
  - group D: lemma + ಯಿತು (ಕಲಿಯಿತು); P + ುವು (ಕಲಿತುವು)
- Shorter forms exist for unlisted -ು verbs, unlisted -ಎ/-ಇ verbs, group C and group D; groups A and B do not have them. Past: P + ೆ (1sg), P + ಿ (2sg), P (3sg masc: ಮಾಡಿದ). Future: S + ುವೆ (2sg), S + ುವ (3sg masc); verbs ending in -ು (unlisted and group C) also S + ುವೆ for 1sg, verbs ending in -ಎ/-ಇ (unlisted and group D) do not have a shorter 1sg future.
- 2sg nonpast: unlisted verbs, group C and group D take ುತ್ತೀಯೆ, also ುತ್ತೀ; group A takes only ುತ್ತೀಯೆ, except ಕೊಳ್ಳು; ಹೋಗು, ಆಗು and ಕೊಳ್ಳು take only ುತ್ತೀ.

Irregular imperative: ಬರು -> ಬಾ (2sg), ಬನ್ನಿ (polite and plural).`

export const KANNADA_WRITTEN_EXAMPLES: string = renderKannadaVerbTable(KANNADA_RULES_EXAMPLE_LEMMAS)
  .split('\n')
  .filter(line => !line.startsWith('  spoken ') && !line.startsWith('  written hortative'))
  .join('\n')

export const KANNADA_WRITTEN_RULES_AND_EXAMPLES = `${KANNADA_WRITTEN_RULES}\n\nExample verbs, full written forms\n${KANNADA_WRITTEN_EXAMPLES}`


export function verbReferenceFor(language: string): string | undefined {
  return language === 'kannada' ? KANNADA_WRITTEN_RULES_AND_EXAMPLES : undefined
}
