import { describe, expect, it } from 'vitest'
import type { CompactionRecord } from './compactions'
import { itemFacts, learnerSummary, practiceVerdict, type LearnerSummary } from './facts'
import type { PracticeResult, PracticeSession } from './types'

const DAY = 86_400_000
const T0 = 100 * DAY

const compactions = (texts: string[], createdAt = 1): CompactionRecord[] => [
  { createdAt, extract: { items: texts.map((text) => ({ kind: 'word' as const, text, meaning: 'm' })) } },
]

function sessionOf(
  id: string,
  startedAt: number,
  answers: { key: string; correct: boolean; at: number; missNote?: string }[],
  extra: Partial<PracticeSession> = {},
): PracticeSession {
  const items = answers.map((a, i) => ({ id: `item-${i + 1}`, kind: 'word' as const, word: a.key, translation: 'x', sourceKey: a.key }))
  const results: PracticeResult[] = answers.map((a, i) => ({
    itemId: `item-${i + 1}`,
    correct: a.correct,
    answer: 'a',
    correctForm: 'a',
    correction: '',
    causeItemId: null,
    missNote: a.missNote ?? '',
    at: a.at,
  }))
  return { id, items, results, messages: [], startedAt, finishedAt: startedAt + 100, abandonedAt: null, score: results.filter((r) => r.correct).length, ...extra }
}

const one = (sessions: PracticeSession[], now: number, currentSessionId?: string) =>
  itemFacts({ compactions: compactions(['a']), sessions, currentSessionId, now })[0]

const right = (n: number) => Array.from({ length: n }, (_, i) => sessionOf(`s${i}`, T0 + i * 10, [{ key: 'a', correct: true, at: T0 + i * 10 }]))

describe('itemFacts', () => {
  it('needs practice when never practised, with no gap', () => {
    const f = one([], T0)
    expect(f).toMatchObject({ lastResult: null, gapDays: null, dueAt: null, needsPractice: true, timesPractised: 0, learnedAt: 1 })
  })

  it('has a 1 day gap after one right answer, due only after a day has passed', () => {
    const sessions = right(1)
    expect(one(sessions, T0 + DAY).needsPractice).toBe(false)
    const after = one(sessions, T0 + DAY + 1)
    expect(after.gapDays).toBe(1)
    expect(after.needsPractice).toBe(true)
  })

  it('has a 4 day gap after three right answers in a row', () => {
    const f = one(right(3), T0 + 1000)
    expect(f.rightInARow).toBe(3)
    expect(f.gapDays).toBe(4)
  })

  it('goes back to a 1 day gap after right, right, wrong, and keeps the miss note', () => {
    const sessions = [
      sessionOf('s0', T0, [{ key: 'a', correct: true, at: T0 }]),
      sessionOf('s1', T0 + 10, [{ key: 'a', correct: true, at: T0 + 10 }]),
      sessionOf('s2', T0 + 20, [{ key: 'a', correct: false, at: T0 + 20, missNote: 'mixed up the ending' }]),
    ]
    const f = one(sessions, T0 + 30)
    expect(f).toMatchObject({ gapDays: 1, rightInARow: 0, recentMisses: 1, lastResult: 'wrong', lastMissNote: 'mixed up the ending' })
  })

  it('has a 1 day gap after wrong then right', () => {
    const sessions = [
      sessionOf('s0', T0, [{ key: 'a', correct: false, at: T0 }]),
      sessionOf('s1', T0 + 10, [{ key: 'a', correct: true, at: T0 + 10 }]),
    ]
    const f = one(sessions, T0 + 30)
    expect(f).toMatchObject({ gapDays: 1, rightInARow: 1 })
  })

  it('ignores the current session and unfinished sessions, and counts abandoned ones', () => {
    const current = sessionOf('current', T0, [{ key: 'a', correct: true, at: T0 }])
    const open = sessionOf('open', T0, [{ key: 'a', correct: true, at: T0 }], { finishedAt: null })
    expect(one([current, open], T0 + 10, 'current').timesPractised).toBe(0)

    const abandoned = sessionOf('ab', T0, [{ key: 'a', correct: true, at: T0 }], { finishedAt: null, abandonedAt: T0 + 50 })
    expect(one([abandoned], T0 + 100).timesPractised).toBe(1)
  })
})

describe('learnerSummary', () => {
  it('counts never practised, past due and needing practice, and lists the last scores oldest first', () => {
    const now = T0 + 5 * DAY
    const sessions = [
      sessionOf('s1', T0, [{ key: 'a', correct: true, at: T0 }, { key: 'b', correct: true, at: T0 + 1 }], { score: 2 }),
      sessionOf('s2', T0 + 4 * DAY, [{ key: 'b', correct: true, at: T0 + 4 * DAY }], { score: 7 }),
      sessionOf('s3', T0 + 4 * DAY + 10, [{ key: 'b', correct: true, at: T0 + 4 * DAY + 10 }], { score: 5 }),
      sessionOf('s4', T0 + 4 * DAY + 20, [{ key: 'b', correct: true, at: T0 + 4 * DAY + 20 }], { score: 9 }),
    ]
    const facts = itemFacts({ compactions: compactions(['a', 'b', 'c']), sessions, now })
    const summary = learnerSummary(facts, sessions, now)

    expect(summary).toMatchObject({ itemsLearned: 3, neverPractised: 1, pastDue: 1, needsPractice: 2, lastScores: [7, 5, 9], lastLearnedAt: 1 })
    expect(summary.lastPractisedAt).toBe(T0 + 4 * DAY + 20)
  })
})

describe('practiceVerdict', () => {
  const summary = (itemsLearned: number, needsPractice: number): LearnerSummary => ({
    itemsLearned,
    neverPractised: needsPractice,
    pastDue: 0,
    needsPractice,
    lastScores: [],
    lastPractisedAt: null,
    lastLearnedAt: null,
  })

  it('is practise when 10 items need practice', () => expect(practiceVerdict(summary(20, 10))).toBe('practise'))
  it('is learn when 4 items need practice', () => expect(practiceVerdict(summary(20, 4))).toBe('learn'))
  it('is null when 7 items need practice', () => expect(practiceVerdict(summary(20, 7))).toBeNull())
  it('is null when nothing is learned', () => expect(practiceVerdict(summary(0, 0))).toBeNull())
})

