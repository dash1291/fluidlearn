import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const read = <T>(f: string) => JSON.parse(readFileSync(join(HERE, f), 'utf8')) as T

interface Cell {
  lemma: string
  gloss: string
  tense: string
  person: string
  person_detail: string
  register: string
  native: string[]
  roman: string[]
  source: { name: string; url: string; revision_id: number; template: string; page_or_section: string }
  confidence: string
  note: string
}

const cells = read<Cell[]>('written-forms-v1.json')
const dropped = read<{ lemma: string; tense: string; person_detail: string; forms: string[]; rule: string }[]>('dropped.json')
const rules = read<Record<string, string>>('drop-rules.json')
const sample = read<string[]>('sample-v1.json')
const examples = read<string[]>('examples-v1.json')
const verbs = read<{ lemma: string }[]>('verbs.json')

const errors: string[] = []
const fail = (m: string) => errors.push(m)
const TAMIL_ONLY = /^[஀-௿ ]+$/
const FLAGS = new Set(['read', 'inferred', 'conflict'])
const key = (c: { lemma: string; tense: string; person_detail: string; register: string }) => `${c.lemma}|${c.tense}|${c.person_detail}|${c.register}`

const seen = new Set<string>()
for (const c of cells) {
  const k = key(c)
  if (seen.has(k)) fail(`duplicate key ${k}`)
  seen.add(k)
  for (const f of ['lemma', 'gloss', 'tense', 'person', 'person_detail', 'register', 'confidence', 'note'] as const) {
    if (typeof c[f] !== 'string') fail(`${k}: ${f} is not a string`)
  }
  if (!c.lemma || !c.tense || !c.person_detail) fail(`${k}: empty key field`)
  if (c.register !== 'written') fail(`${k}: register ${c.register}`)
  if (!FLAGS.has(c.confidence)) fail(`${k}: confidence ${c.confidence}`)
  if (!Array.isArray(c.native) || c.native.length === 0) fail(`${k}: native empty`)
  if (!Array.isArray(c.roman) || c.roman.length !== c.native?.length) fail(`${k}: roman does not match native`)
  for (const f of c.native ?? []) {
    if (f !== f.normalize('NFC')) fail(`${k}: ${f} is not NFC`)
    if (!TAMIL_ONLY.test(f)) fail(`${k}: ${f} has a character outside Tamil script`)
  }
  const s = c.source
  if (!s || !s.url?.startsWith('https://en.wiktionary.org/wiki/') || !Number.isInteger(s.revision_id) || !s.template || !s.page_or_section) fail(`${k}: source incomplete`)
}

for (const d of dropped) {
  if (!rules[d.rule]) fail(`dropped ${d.lemma}|${d.tense}|${d.person_detail}: rule ${d.rule} is not in drop-rules.json`)
}

const lemmas = new Set(verbs.map(v => v.lemma))
for (const e of examples) if (!lemmas.has(e)) fail(`example ${e} is not a verb in the key`)
const sampleSeen = new Set<string>()
for (const k of sample) {
  if (!seen.has(k)) fail(`sample cell not in key: ${k}`)
  if (sampleSeen.has(k)) fail(`duplicate sample cell ${k}`)
  sampleSeen.add(k)
  if (k.split('|')[2].startsWith('verbal_noun_')) fail(`sample has a verbal noun: ${k}`)
  if (examples.includes(k.split('|')[0])) fail(`sample has a cell from example verb: ${k}`)
}

if (errors.length) {
  console.error(errors.slice(0, 40).join('\n'))
  console.error(`${errors.length} errors`)
  process.exit(1)
}
console.log(`ok: ${cells.length} cells, ${verbs.length} verbs, ${dropped.length} dropped, ${sample.length} sample cells, ${examples.length} example verbs`)
