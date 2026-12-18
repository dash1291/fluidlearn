import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
interface Cell {
  lemma: string
  tense: string
  person_detail: string
  native: string[]
}
interface Verb {
  lemma: string
  headword?: string
  gloss: string
  class: string[]
}
const cells = JSON.parse(readFileSync(join(HERE, 'written-forms-v1.json'), 'utf8')) as Cell[]
const verbs = JSON.parse(readFileSync(join(HERE, 'verbs.json'), 'utf8')) as Verb[]

const shortGloss = (g: string) => g.split(';')[0].split(',').slice(0, 3).join(',').trim()
const form = (lemma: string, tense: string, detail: string) => {
  const c = cells.find(x => x.lemma === lemma && x.tense === tense && x.person_detail === detail)
  if (!c) throw new Error(`no key cell ${lemma} ${tense} ${detail}`)
  return c.native.join(' / ')
}

const groups = new Map<string, Verb[]>()
for (const v of verbs) if (v.headword) groups.set(v.headword, [...(groups.get(v.headword) ?? []), v])

const lines: string[] = []
for (const [headword, entries] of groups) {
  if (entries.length < 2) continue
  const parts = entries
    .map(v => ({ v, cls: Number(v.class[0].split('|')[1]) }))
    .sort((a, b) => a.cls - b.cls)
    .map(({ v, cls }) => `"${shortGloss(v.gloss)}" class ${cls}: ${form(v.lemma, 'past', '1sg')}, ${form(v.lemma, 'infinitive', 'plain')}`)
  lines.push(`${headword}: ${parts.join('; ')}`)
}

const text = `Verbs with one spelling and two meanings: the meaning decides the paradigm, so read the English before choosing the class. Each entry gives past 1sg and infinitive.\n${lines.join('\n')}`
writeFileSync(join(HERE, '../../src/lang-app/reference/tamil-pairs.ts'), `export const TAMIL_WRITTEN_PAIRS = ${JSON.stringify(text)}\n`)
console.log(`wrote ${lines.length} pairs, ${text.length} characters`)
