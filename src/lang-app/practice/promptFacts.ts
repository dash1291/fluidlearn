import type { PracticeItem } from './types'
import { itemFacts, learnerSummary, practiceVerdict } from './facts'
import type { CompactionRecord } from './compactions'
import { keyOfSessionItem } from './pool'
import { itemLabel } from './summary'
import type { PracticeSession } from './types'

export interface PromptFacts {
  verdict: 'practise' | 'learn' | null
  items: {
    id: string
    text: string
    practisedBefore: boolean
    recentMisses: number
    lastMissNote: string | null
  }[]
}

export function promptFactsFor(args: {
  compactions: CompactionRecord[]
  sessions: PracticeSession[]
  session: PracticeSession
  now: number
}): PromptFacts {
  const facts = itemFacts({ compactions: args.compactions, sessions: args.sessions, currentSessionId: args.session.id, now: args.now })
  const byKey = new Map(facts.map((f) => [f.key, f]))
  return {
    verdict: practiceVerdict(learnerSummary(facts, args.sessions, args.now)),
    items: args.session.items.map((item: PracticeItem) => {
      const f = byKey.get(keyOfSessionItem(item))
      return {
        id: item.id,
        text: itemLabel(item),
        practisedBefore: (f?.timesPractised ?? 0) > 0,
        recentMisses: f?.recentMisses ?? 0,
        lastMissNote: f?.lastMissNote ?? null,
      }
    }),
  }
}

export function factsSection(facts: PromptFacts | null | undefined): string {
  if (!facts) return ''
  const lines = facts.items.map((i) => {
    const parts = [i.practisedBefore ? 'practised before' : 'not practised before']
    if (i.recentMisses > 0) parts.push('missed in earlier sessions')
    if (i.lastMissNote) parts.push(`last miss: ${i.lastMissNote}`)
    return `- ${i.id}: ${i.text}: ${parts.join('; ')}`
  })
  return `## What the learner's history says

Verdict from earlier sessions: ${facts.verdict ?? 'none'}.
${lines.join('\n')}

Use this only for the closing line. Never state a count or number of items.

`
}
