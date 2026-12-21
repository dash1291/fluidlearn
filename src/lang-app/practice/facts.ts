import type { CompactionRecord } from './compactions'
import { countedSessions, keyOfSessionItem, MIN_POOL, poolFrom, SESSION_SIZE } from './pool'
import type { PracticeSession } from './types'

const DAY_MS = 86_400_000
const RECENT_WINDOW = 3

export interface ItemFacts {
  key: string
  text: string
  kind: 'word' | 'pattern'
  learnedAt: number
  timesPractised: number
  lastResult: 'right' | 'wrong' | null
  rightInARow: number
  lastPractisedAt: number | null
  gapDays: number | null
  dueAt: number | null
  needsPractice: boolean
  recentMisses: number
  lastMissNote: string | null
}

export interface LearnerSummary {
  itemsLearned: number
  neverPractised: number
  pastDue: number
  needsPractice: number
  lastScores: number[]
  lastPractisedAt: number | null
  lastLearnedAt: number | null
}

interface Answer {
  at: number
  correct: boolean
  missNote: string
}

function answersByKey(sessions: PracticeSession[]): Map<string, Answer[]> {
  const byKey = new Map<string, Answer[]>()
  for (const s of sessions) {
    for (const r of s.results) {
      const item = s.items.find((i) => i.id === r.itemId)
      if (!item) continue
      const key = keyOfSessionItem(item)
      const list = byKey.get(key) ?? []
      list.push({ at: r.at, correct: r.correct, missNote: r.missNote })
      byKey.set(key, list)
    }
  }
  for (const list of byKey.values()) list.sort((a, b) => a.at - b.at)
  return byKey
}

export function itemFacts(args: {
  compactions: CompactionRecord[]
  sessions: PracticeSession[]
  currentSessionId?: string
  now: number
}): ItemFacts[] {
  const answers = answersByKey(countedSessions(args.sessions, args.currentSessionId))
  return poolFrom(args.compactions).map(({ key, entry, learnedAt }) => {
    const list = answers.get(key) ?? []
    const latest = list[list.length - 1]
    let rightInARow = 0
    for (let i = list.length - 1; i >= 0 && list[i].correct; i--) rightInARow++
    const gapDays = !latest ? null : latest.correct ? 2 ** (rightInARow - 1) : 1
    const dueAt = latest && gapDays !== null ? latest.at + gapDays * DAY_MS : null
    const recent = list.slice(-RECENT_WINDOW)
    const lastWrong = [...list].reverse().find((a) => !a.correct)
    return {
      key,
      text: entry.text,
      kind: entry.kind === 'pattern' ? 'pattern' : 'word',
      learnedAt,
      timesPractised: list.length,
      lastResult: latest ? (latest.correct ? 'right' : 'wrong') : null,
      rightInARow,
      lastPractisedAt: latest ? latest.at : null,
      gapDays,
      dueAt,
      needsPractice: dueAt === null || args.now > dueAt,
      recentMisses: recent.filter((a) => !a.correct).length,
      lastMissNote: lastWrong ? lastWrong.missNote : null,
    }
  })
}

export function learnerSummary(facts: ItemFacts[], sessions: PracticeSession[], _now: number): LearnerSummary {
  const neverPractised = facts.filter((f) => f.lastResult === null).length
  const pastDue = facts.filter((f) => f.lastResult !== null && f.needsPractice).length
  const finished = sessions
    .filter((s) => s.finishedAt !== null && s.score !== null)
    .sort((a, b) => a.startedAt - b.startedAt)
  const practisedAt = facts.map((f) => f.lastPractisedAt).filter((t): t is number => t !== null)
  return {
    itemsLearned: facts.length,
    neverPractised,
    pastDue,
    needsPractice: neverPractised + pastDue,
    lastScores: finished.slice(-RECENT_WINDOW).map((s) => s.score as number),
    lastPractisedAt: practisedAt.length ? Math.max(...practisedAt) : null,
    lastLearnedAt: facts.length ? Math.max(...facts.map((f) => f.learnedAt)) : null,
  }
}

export function practiceVerdict(summary: LearnerSummary): 'practise' | 'learn' | null {
  if (summary.needsPractice >= SESSION_SIZE) return 'practise'
  if (summary.itemsLearned > 0 && summary.needsPractice < MIN_POOL) return 'learn'
  return null
}
