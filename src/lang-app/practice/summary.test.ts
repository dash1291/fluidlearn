import { describe, expect, it } from 'vitest'
import { finished, result, word } from './fixtures'
import { buildPracticeSummary } from './summary'

describe('buildPracticeSummary', () => {
  it('lists finished past sessions as past scores and leaves out abandoned ones', () => {
    const a = word('a')
    const current = finished([result(a.id, true, 300)], [a])
    const past = finished([result(a.id, true, 100)], [a])
    const abandoned = { ...finished([result(a.id, false, 200)], [a]), id: 'abandoned', finishedAt: null, score: null, abandonedAt: 250 }

    const summary = buildPracticeSummary(current, [past, abandoned, current])

    expect(summary.pastScores).toEqual([{ score: 1, size: 1, finishedAt: 100 }])
  })
})
