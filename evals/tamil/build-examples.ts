import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EXAMPLE_GLOSS, EXAMPLE_ROWS } from './example-rows'

const HERE = dirname(fileURLToPath(import.meta.url))
interface Cell {
  lemma: string
  tense: string
  person_detail: string
  native: string[]
}
const cells = JSON.parse(readFileSync(join(HERE, 'written-forms-v1.json'), 'utf8')) as Cell[]
const lemmas = JSON.parse(readFileSync(join(HERE, 'examples-v1.json'), 'utf8')) as string[]
const verbs = JSON.parse(readFileSync(join(HERE, 'verbs.json'), 'utf8')) as { lemma: string; class: string[] }[]

const lines: string[] = []
for (const lemma of lemmas) {
  const cls = verbs.find(v => v.lemma === lemma)!.class[0].split('|')[1]
  lines.push(`${lemma} (${EXAMPLE_GLOSS[lemma]}), class ${cls}`)
  for (const row of EXAMPLE_ROWS) {
    const forms = row.cells.map(([t, d]) => {
      const c = cells.find(x => x.lemma === lemma && x.tense === t && x.person_detail === d)
      if (!c) throw new Error(`no key cell ${lemma} ${t} ${d}`)
      return c.native.join(' / ')
    })
    lines.push(`  ${row.label}: ${forms.join(', ')}`)
  }
}

const out = `export const TAMIL_WRITTEN_EXAMPLES = ${JSON.stringify(lines.join('\n'))}\n`
writeFileSync(join(HERE, '../../src/lang-app/reference/tamil-examples.ts'), out)
console.log(`wrote ${lines.length} lines, ${lines.join('\n').length} characters`)
