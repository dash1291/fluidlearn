import { serializeForSummary } from '@fluid/ui'
import type { LanguageMemoryData } from '../memory/types'
import { messagesAfterMarker } from './compactions'
import type { CompactionRecord } from './compactions'
import { learnSummaryFrom } from './learnSummary'
import { itemLabel } from './summary'
import type { PracticeSession } from './types'

const date = (ms: number) => new Date(ms).toISOString().slice(0, 10)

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

function learnConversation(messages: unknown[] | null | undefined, extractedThrough: number | null): string[] {
  const all = (messages ?? []) as Parameters<typeof serializeForSummary>[0]
  const text = serializeForSummary(
    extractedThrough !== null
      ? messagesAfterMarker(all, extractedThrough)
      : learnSummaryFrom(all) === null
        ? all
        : all.slice(1),
  )
  return text ? [text] : []
}

function pastResults(sessions: PracticeSession[]): string[] {
  const lines: string[] = []
  for (const s of sessions) {
    const closedAt = s.finishedAt ?? s.abandonedAt
    if (closedAt === null || (s.finishedAt === null && s.results.length === 0)) continue
    lines.push(`Session ${date(closedAt)}${s.finishedAt === null ? ' (abandoned by the learner before it finished)' : ''}:`)
    const label = (id: string) => {
      const item = s.items.find((i) => i.id === id)
      return item ? itemLabel(item) : id
    }
    for (const r of s.results) {
      const tied = !r.correct && r.causeItemId !== null ? ` | miss tied to: ${label(r.causeItemId)}` : ''
      const correction = r.correction ? ` | correction: ${r.correction}` : ''
      lines.push(`- ${label(r.itemId)} | ${r.correct ? 'right' : 'wrong'}${correction}${tied}`)
    }
  }
  return lines
}

function taughtInLearn(compactions: CompactionRecord[]): string[] {
  const lines: string[] = []
  for (const c of compactions) {
    lines.push(`### ${date(c.createdAt)}`)
    if (!c.extract) {
      lines.push('(not yet extracted)')
      continue
    }
    for (const i of c.extract.items) {
      const romanized = i.romanized ? ` (${i.romanized})` : ''
      const note = i.note ? `; ${i.note}` : ''
      lines.push(`- ${i.text}${romanized} — ${i.meaning} [${i.kind}]${note}`)
    }
  }
  return lines
}

function section(title: string, lines: string[], empty: string): string {
  return `## ${title}\n\n${lines.length > 0 ? lines.join('\n') : empty}`
}

export function practiceMaterial(args: {
  memory: LanguageMemoryData | null
  messages: unknown[] | null | undefined
  sessions: PracticeSession[]
  compactions?: CompactionRecord[]
  extractedThrough?: number | null
}): string {
  const conversation = learnConversation(args.messages, args.extractedThrough ?? null)
  const noConversation =
    args.extractedThrough != null && (args.messages ?? []).length > 0
      ? 'The recent Learn conversation is already listed in the items above.'
      : 'No Learn conversation yet.'
  return [
    section('Words and patterns stored for this learner', storedMaterial(args.memory), 'Nothing is stored yet.'),
    section('Taught in Learn, by date', taughtInLearn(args.compactions ?? []), 'Nothing saved yet.'),
    section('Learn conversation since the last saved compaction', conversation, noConversation),
    section('Past practice results', pastResults(args.sessions), 'No practice results yet.'),
  ].join('\n\n')
}
