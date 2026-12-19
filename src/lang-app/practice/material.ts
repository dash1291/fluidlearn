import type { LanguageMemoryData } from '../memory/types'
import type { CompactionRecord } from './compactions'
import { poolFrom } from './select'

function storedMaterial(memory: LanguageMemoryData | null): string[] {
  const lines: string[] = []
  for (const v of Object.values(memory?.vocabulary ?? {})) {
    lines.push(`- ${v.word} = ${v.translation}${v.pronunciation ? ` (${v.pronunciation})` : ''}`)
  }
  for (const [word, w] of Object.entries(memory?.words ?? {})) {
    if (w.meaning) lines.push(`- ${word} = ${w.meaning}`)
  }
  for (const m of memory?.learningPlan?.milestones ?? []) {
    for (const u of m.units ?? []) {
      if (u.status === 'pending' || !u.detail) continue
      lines.push(`Unit ${u.id}: ${u.title}`)
      for (const p of u.detail.goalPhrases) lines.push(`- phrase: ${p.native} / ${p.romanized} = ${p.english}`)
      for (const p of u.detail.vocabulary) lines.push(`- vocabulary: ${p.native} / ${p.romanized} = ${p.english}`)
      for (const g of u.detail.grammar) {
        const examples = g.examples.map((e) => `${e.native} / ${e.romanized} = ${e.english}`).join('; ')
        lines.push(`- pattern: ${g.pattern} = ${g.meaning}${g.trap ? ` | trap: ${g.trap}` : ''} | examples: ${examples}`)
      }
    }
  }
  return lines
}

function taughtItems(compactions: CompactionRecord[]): string[] {
  return poolFrom(compactions).map(({ entry }) => {
    const romanized = entry.romanized ? ` (${entry.romanized})` : ''
    return `- ${entry.text}${romanized} = ${entry.meaning}`
  })
}

function section(title: string, lines: string[], empty: string): string {
  return `## ${title}\n\n${lines.length > 0 ? lines.join('\n') : empty}`
}

export function practiceMaterial(args: { memory: LanguageMemoryData | null; compactions?: CompactionRecord[] }): string {
  return [
    section('Words and patterns stored for this learner', storedMaterial(args.memory), 'Nothing is stored yet.'),
    section('Everything taught in Learn', taughtItems(args.compactions ?? []), 'Nothing saved yet.'),
  ].join('\n\n')
}
