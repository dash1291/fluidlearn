import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sampleSpread } from '../verb-forms/run-verb-eval'
import type { VerbForm } from '../../src/lang-app/reference/verb-form'

const HERE = dirname(fileURLToPath(import.meta.url))
const cells = JSON.parse(readFileSync(join(HERE, 'written-forms-v1.json'), 'utf8')) as VerbForm[]
const examples = new Set(JSON.parse(readFileSync(join(HERE, 'examples-v1.json'), 'utf8')) as string[])
const picked = sampleSpread(cells.filter(c => !examples.has(c.lemma) && !c.person_detail.startsWith('verbal_noun_')), 150, 5)
const key = (c: VerbForm) => `${c.lemma}|${c.tense}|${c.person_detail}|${c.register}`
writeFileSync(join(HERE, 'sample-v1.json'), JSON.stringify(picked.map(key), null, 1) + '\n')
console.log(picked.length)
