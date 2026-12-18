import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generate } from './rules-code'
import { classCandidates } from './class-cues'
import { EXAMPLE_ROWS } from './example-rows'
import { TAMIL_WRITTEN_RULES_AND_EXAMPLES } from '../../src/lang-app/reference/tamil-rules'

const HERE = dirname(fileURLToPath(import.meta.url))
const read = <T>(f: string) => JSON.parse(readFileSync(join(HERE, f), 'utf8')) as T

interface Cell {
  lemma: string
  headword?: string
  tense: string
  person_detail: string
  native: string[]
}
interface Verb {
  lemma: string
  headword?: string
  class: string[]
}

const cells = read<Cell[]>('written-forms-v1.json').filter(c => !c.person_detail.startsWith('verbal_noun_'))
const verbs = read<Verb[]>('verbs.json')
const classesOf = new Map(verbs.map(v => [v.lemma, v.class.map(c => Number(c.split('|')[1]))]))
const headwordOf = new Map(verbs.map(v => [v.lemma, v.headword ?? v.lemma]))

const byTense = new Map<string, { n: number; ok: number }>()
const byClass = new Map<number, { n: number; ok: number }>()
const bad: string[] = []
let ok = 0
for (const c of cells) {
  const classes = classesOf.get(c.lemma) ?? []
  const word = headwordOf.get(c.lemma) ?? c.lemma
  const made = new Set<string>()
  for (const cls of classes) for (const f of generate(word, cls, c.tense, c.person_detail) ?? []) made.add(f)
  const same = made.size === c.native.length && c.native.every(n => made.has(n))
  const cls = classes[0]
  for (const [map, k] of [[byTense, c.tense], [byClass, cls]] as const) {
    const e = (map as Map<string | number, { n: number; ok: number }>).get(k) ?? { n: 0, ok: 0 }
    e.n++
    if (same) e.ok++
    ;(map as Map<string | number, { n: number; ok: number }>).set(k, e)
  }
  if (same) ok++
  else bad.push(`${c.lemma} ${c.tense} ${c.person_detail}: key ${c.native.join('/')} rules ${[...made].join('/') || '(none)'}`)
}

console.log(`covered cells (all tenses except verbal_noun_*): ${cells.length}; rules equal the key: ${ok}`)
console.log('per tense')
for (const [t, e] of byTense) console.log(`  ${t}: ${e.ok} of ${e.n}`)
console.log('per class (first class of the entry)')
for (const [k, e] of [...byClass].sort((a, b) => a[0] - b[0])) console.log(`  class ${k}: ${e.ok} of ${e.n}`)
console.log(`disagreements: ${bad.length}`)
for (const m of bad) console.log('  ' + m)

let unique = 0
let contains = 0
const unsure: string[] = []
for (const v of verbs) {
  const cand = classCandidates(v.headword ?? v.lemma)
  const truth = v.class.map(c => Number(c.split('|')[1]))
  if (cand.length === 1 && truth.includes(cand[0])) unique++
  if (truth.some(t => cand.includes(t))) contains++
  if (cand.length !== 1) unsure.push(`${v.lemma} (${truth.join('/')}) -> ${cand.join('/')}`)
}
console.log(`class cues by shape, ${verbs.length} entries: one class and right ${unique}; right class among candidates ${contains}; several candidates ${unsure.length}`)
for (const m of unsure) console.log('  ' + m)

const allCells = read<Cell[]>('written-forms-v1.json')
const exampleText = TAMIL_WRITTEN_RULES_AND_EXAMPLES.split('Example verbs, full written forms')[1]
let exampleForms = 0
let exampleWrong = 0
let lemma = ''
for (const line of exampleText.split('\n')) {
  const head = line.match(/^(\S+) \(.*\), class \d$/)
  if (head) {
    lemma = head[1]
    continue
  }
  const row = line.match(/^ {2}(.+?): (.+)$/)
  if (!row) continue
  const spec = EXAMPLE_ROWS.find(r => r.label === row[1])
  const shown = row[2].split(', ')
  if (!spec || shown.length !== spec.cells.length) {
    console.log(`  example row not understood: ${lemma} ${line}`)
    exampleWrong++
    continue
  }
  spec.cells.forEach(([t, d], i) => {
    const c = allCells.find(x => x.lemma === lemma && x.tense === t && x.person_detail === d)
    exampleForms++
    if (!c || c.native.join(' / ') !== shown[i]) {
      exampleWrong++
      console.log(`  example form differs: ${lemma} ${t} ${d}: text ${shown[i]} key ${c?.native.join(' / ')}`)
    }
  })
}
console.log(`example-verb forms in the rules text: ${exampleForms}; differing from the key: ${exampleWrong}`)

let pairForms = 0
let pairWrong = 0
for (const line of TAMIL_WRITTEN_RULES_AND_EXAMPLES.split('\n')) {
  const head = line.match(/^(\S+): "/)
  if (!head) continue
  for (const m of line.matchAll(/class (\d): ([^;]+)/g)) {
    const entry = verbs.find(v => v.headword === head[1] && v.class[0].endsWith(`|${m[1]}`))
    const [past, inf] = m[2].split(', ')
    for (const [t, d, shown] of [['past', '1sg', past], ['infinitive', 'plain', inf]] as const) {
      const c = allCells.find(x => x.lemma === entry?.lemma && x.tense === t && x.person_detail === d)
      pairForms++
      if (!c || c.native.join(' / ') !== shown) {
        pairWrong++
        console.log(`  pair form differs: ${head[1]} class ${m[1]} ${t}: text ${shown} key ${c?.native.join(' / ')}`)
      }
    }
  }
}
console.log(`same-spelling pair forms in the rules text: ${pairForms}; differing from the key: ${pairWrong}`)
process.exitCode = bad.length === 0 && exampleWrong === 0 && pairWrong === 0 ? 0 : 1
