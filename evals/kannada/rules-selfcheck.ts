import verbForms from './verb-forms-v0.json'

type Kind = 'u' | 'ei' | 'irreg' | 'hogu'
interface Verb {
  kind: Kind
  past?: string
  imp?: [string, string]
}

const VERBS: Record<string, Verb> = {
  ಮಾಡು: { kind: 'u' },
  ನೋಡು: { kind: 'u' },
  ಹೇಳು: { kind: 'u' },
  ಓದು: { kind: 'u' },
  ಏಳು: { kind: 'u' },
  ಕೂರು: { kind: 'u' },
  ಮಾತನಾಡು: { kind: 'u' },
  ಬರೆ: { kind: 'ei' },
  ಕುಡಿ: { kind: 'ei' },
  ಕೊಡು: { kind: 'irreg', past: 'ಕೊಟ್ಟ' },
  ಬರು: { kind: 'irreg', past: 'ಬಂದ', imp: ['ಬಾ', 'ಬನ್ನಿ'] },
  ಹೋಗು: { kind: 'hogu', past: 'ಹೋದ' },
  ಆಗು: { kind: 'hogu', past: 'ಆದ' },
}

const PERSONS = ['1sg', '2sg', '3sg_masc', '3sg_fem', '3sg_neuter', '1pl', '2_polite_pl', '3pl', '3pl_neuter'] as const

function stems(lemma: string, v: Verb) {
  const S = v.kind === 'ei' ? lemma + 'ಯ' : lemma.slice(0, -1)
  const P = v.past ?? (v.kind === 'ei' ? lemma + 'ದ' : S + 'ಿದ')
  return { S, P }
}

function forms(lemma: string, v: Verb): Record<string, string[]> {
  const { S, P } = stems(lemma, v)
  const out: Record<string, string[]> = {}
  const set = (key: string, list: string[]) => (out[key] = list)
  const shorter = v.kind === 'u' || v.kind === 'ei'

  const nonpast = ['ುತ್ತೇನೆ', 'ುತ್ತೀ', 'ುತ್ತಾನೆ', 'ುತ್ತಾಳೆ', 'ುತ್ತದೆ', 'ುತ್ತೇವೆ', 'ುತ್ತೀರಿ', 'ುತ್ತಾರೆ', 'ುತ್ತವೆ']
  const future = ['ುವೆನು', 'ುವಿ', 'ುವನು', 'ುವಳು', 'ುವುದು', 'ುವೆವು', 'ುವಿರಿ', 'ುವರು', 'ುವುವು']
  const negative = ['ೆನು', 'ೆ', 'ನು', 'ಳು', 'ದು', 'ೆವು', 'ರಿ', 'ರು', 'ವು']
  const past = ['ೆನು', 'ೆ', 'ನು', 'ಳು', '', 'ೆವು', 'ಿರಿ', 'ರು', '']

  const neuterSg = v.kind === 'hogu' ? P.slice(0, -1) + 'ಯಿತು' : v.kind === 'irreg' ? P + 'ಿತು' : S + 'ಿತು'
  const neuterPl = v.kind === 'irreg' ? P + 'ವು' : P + 'ುವು'
  past[4] = ''
  PERSONS.forEach((p, i) => {
    set(`nonpast ${p}`, [S + nonpast[i]])
    set(`future ${p}`, [S + future[i]])
    set(`negative ${p}`, [S + negative[i]])
    set(`past ${p}`, [P + past[i]])
  })
  set('nonpast 2sg', [S + 'ುತ್ತೀ', S + 'ುತ್ತೀಯೆ'])
  set('past 3sg_neuter', [neuterSg])
  set('past 3pl_neuter', [neuterPl])
  if (shorter) {
    set('past 1sg', [P + 'ೆನು', P + 'ೆ'])
    set('past 2sg', [P + 'ೆ', P + 'ಿ'])
    set('past 3sg_masc', [P + 'ನು', P])
    set('future 1sg', [S + 'ುವೆನು', S + 'ುವೆ'])
    set('future 2sg', [S + 'ುವಿ', S + 'ುವೆ'])
    set('future 3sg_masc', [S + 'ುವನು', S + 'ುವ'])
  }
  set('imperative 2sg_informal', [v.imp ? v.imp[0] : lemma])
  set('imperative 2_polite_pl', [v.imp ? v.imp[1] : S + 'ಿರಿ'])
  set('hortative 1pl', [S + 'ುವೆ', S + 'ುವಾ', S + 'ೋಣ'])
  set('optative 3sg_m', [S + 'ಲಿ'])
  return out
}

const DETAIL: Record<string, string> = {
  '2sg_informal': '2sg',
  '3sg_masc': '3sg_masc',
  '3': '3sg_m',
}

interface Cell {
  lemma: string
  tense: string
  register: string
  person_detail: string
  native: string[]
}

const cells = (verbForms as unknown as Cell[]).filter(c => c.register === 'written' && VERBS[c.lemma])
let exact = 0
let subset = 0
const mismatches: string[] = []

for (const c of cells) {
  const table = forms(c.lemma, VERBS[c.lemma])
  let key: string
  if (c.tense === 'imperative') key = `imperative ${c.person_detail === '2_polite_pl' ? '2_polite_pl' : '2sg_informal'}`
  else if (c.tense === 'hortative') key = 'hortative 1pl'
  else if (c.tense === 'optative') key = 'optative 3sg_m'
  else key = `${c.tense} ${DETAIL[c.person_detail] ?? c.person_detail}`
  const rule = table[key]
  if (!rule) {
    mismatches.push(`${c.lemma} ${key}: no rule key; data ${c.native.join('/')}`)
    continue
  }
  const inRules = c.native.every(n => rule.includes(n))
  const same = inRules && rule.length === c.native.length
  if (same) exact++
  if (inRules) subset++
  else mismatches.push(`${c.lemma} ${key}: data ${c.native.join('/')} rules ${rule.join('/')}`)
}

console.log(`written cells checked: ${cells.length}`)
console.log(`every data form produced by the rules: ${subset}`)
console.log(`rule set equals data set: ${exact}`)
console.log(`mismatches: ${mismatches.length}`)
for (const m of mismatches) console.log('  ' + m)
console.log(`lemmas with written cells: ${[...new Set(cells.map(c => c.lemma))].length}`)
