import type { CompactionRecord } from './compactions'
import { itemFacts, learnerSummary, practiceVerdict } from './facts'
import type { PracticeSession } from './types'

export type PracticeNudge = 'practise' | 'learn' | null

export function verdictFor(compactions: CompactionRecord[], sessions: PracticeSession[], now: number, currentSessionId?: string): PracticeNudge {
  const facts = itemFacts({ compactions, sessions, currentSessionId, now })
  return practiceVerdict(learnerSummary(facts, sessions, now))
}

export async function loadPracticeNudge(
  compactions: CompactionRecord[],
  listSessions: () => Promise<PracticeSession[]>,
  now: number,
): Promise<PracticeNudge> {
  try {
    return verdictFor(compactions, await listSessions(), now)
  } catch (error) {
    console.error('practice nudge failed', error)
    return null
  }
}
