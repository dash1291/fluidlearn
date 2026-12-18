import type { PracticeItem, PracticeResult, PracticeSession } from './types'

export function newSession(id: string, items: PracticeItem[], now: number): PracticeSession {
  return { id, items, results: [], messages: [], startedAt: now, finishedAt: null, abandonedAt: null, score: null }
}

export type RecordOutcome =
  | { ok: true; session: PracticeSession; remaining: PracticeItem[] }
  | { ok: false; reason: 'unknown_item' | 'already_answered' | 'session_finished' | 'session_abandoned' }

export function recordResult(session: PracticeSession, result: PracticeResult): RecordOutcome {
  if (session.finishedAt !== null) return { ok: false, reason: 'session_finished' }
  if (session.abandonedAt !== null) return { ok: false, reason: 'session_abandoned' }
  if (!session.items.some((i) => i.id === result.itemId)) return { ok: false, reason: 'unknown_item' }
  if (session.results.some((r) => r.itemId === result.itemId)) return { ok: false, reason: 'already_answered' }

  const results = [...session.results, result]
  const remaining = session.items.filter((i) => !results.some((r) => r.itemId === i.id))
  const finished = remaining.length === 0
  return {
    ok: true,
    remaining,
    session: {
      ...session,
      results,
      finishedAt: finished ? result.at : null,
      score: finished ? results.filter((r) => r.correct).length : null,
    },
  }
}

export interface AreaToWorkOn {
  causeItemId: string
  misses: { testedItemId: string; missNote: string; answer: string; correctForm: string }[]
}

export function areasToWorkOn(session: PracticeSession): AreaToWorkOn[] {
  const areas = new Map<string, AreaToWorkOn>()
  for (const r of session.results) {
    if (r.correct || r.causeItemId === null) continue
    const area = areas.get(r.causeItemId) ?? { causeItemId: r.causeItemId, misses: [] }
    area.misses.push({ testedItemId: r.itemId, missNote: r.missNote, answer: r.answer, correctForm: r.correctForm })
    areas.set(r.causeItemId, area)
  }
  return [...areas.values()]
}
