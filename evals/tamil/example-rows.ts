export interface ExampleRow {
  label: string
  cells: [tense: string, detail: string][]
}

const PERSONS = ['1sg', '2sg', '3sg_masc', '3sg_fem', '3sg_honorific', '3sg_neuter', '1pl', '2pl_polite', '3pl_epicene', '3pl_neuter']
const pair = (label: string, tense: string, plain = 'plain', neg = 'negative'): ExampleRow => ({ label, cells: [[tense, plain], [tense, neg]] })

export const EXAMPLE_ROWS: ExampleRow[] = [
  { label: 'present', cells: PERSONS.map(p => ['present', p]) },
  { label: 'past', cells: PERSONS.map(p => ['past', p]) },
  { label: 'future', cells: PERSONS.map(p => ['future', p]) },
  { label: 'negative, every person', cells: [['negative', '1sg']] },
  { label: 'future negative', cells: PERSONS.map(p => ['future_negative', p]) },
  { label: 'imperative 2sg, 2pl', cells: [['imperative', '2sg'], ['imperative', '2pl_polite']] },
  { label: 'prohibitive 2sg, 2pl', cells: [['prohibitive', '2sg'], ['prohibitive', '2pl_polite']] },
  {
    label: 'adjectival participle present, past, future, negative',
    cells: ['nonfinite_present', 'nonfinite_past', 'nonfinite_future', 'nonfinite_negative'].map(t => [t, 'adjectival_participle'] as [string, string]),
  },
  pair('infinitive, negative', 'infinitive'),
  pair('potential, negative', 'potential'),
  pair('cohortative, negative', 'cohortative'),
  pair('conditional, negative', 'conditional'),
  pair('adverbial participle, negative', 'adverbial_participle'),
  { label: 'gerund, second gerund, negative', cells: [['gerund', 'plain'], ['gerund', 'plain_2'], ['gerund', 'negative']] },
]

export const EXAMPLE_GLOSS: Record<string, string> = { செய்: 'do', வா: 'come', போ: 'go', சாப்பிடு: 'eat', கொடு: 'give' }
