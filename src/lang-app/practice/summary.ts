import { areasToWorkOn, type AreaToWorkOn } from './session'
import type { PracticeItem, PracticeSession } from './types'

export const PRACTICE_SUMMARY_TOOL = 'show_practice_summary'

export function itemLabel(item: PracticeItem): string {
  return item.kind === 'word' ? `${item.word} (${item.translation})` : `${item.pattern} (${item.meaning})`
}

export interface PracticeSummaryData {
  score: number
  size: number
  results: {
    itemId: string
    label: string
    correct: boolean
    answer: string
    correctForm: string
    correction: string
  }[]
  areas: (AreaToWorkOn & { label: string })[]
  pastScores: { score: number; size: number; finishedAt: number }[]
}

export function buildPracticeSummary(session: PracticeSession, pastSessions: PracticeSession[]): PracticeSummaryData {
  const label = (id: string) => {
    const item = session.items.find((i) => i.id === id)
    return item ? itemLabel(item) : id
  }
  return {
    score: session.score ?? session.results.filter((r) => r.correct).length,
    size: session.items.length,
    results: session.results.map((r) => ({
      itemId: r.itemId,
      label: label(r.itemId),
      correct: r.correct,
      answer: r.answer,
      correctForm: r.correctForm,
      correction: r.correction,
    })),
    areas: areasToWorkOn(session).map((a) => ({ ...a, label: label(a.causeItemId) })),
    pastScores: pastSessions
      .filter((s) => s.id !== session.id && s.finishedAt !== null && s.score !== null)
      .sort((a, b) => (a.finishedAt as number) - (b.finishedAt as number))
      .map((s) => ({ score: s.score as number, size: s.items.length, finishedAt: s.finishedAt as number })),
  }
}
