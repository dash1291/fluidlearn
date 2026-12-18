import { describe, expect, it } from 'vitest'
import { result, word } from './fixtures'
import { areasToWorkOn, newSession, recordResult } from './session'
import type { PracticeSession } from './types'

const items = [word('a'), word('b'), word('c')]

function ok(outcome: ReturnType<typeof recordResult>): PracticeSession {
  if (!outcome.ok) throw new Error(outcome.reason)
  return outcome.session
}

describe('recordResult', () => {
  it('returns the items still without a result', () => {
    const outcome = recordResult(newSession('s', items, 0), result('word:a', true, 1))

    expect(outcome.ok && outcome.remaining.map((i) => i.id)).toEqual(['word:b', 'word:c'])
  })

  it('refuses an item that is not in the session', () => {
    expect(recordResult(newSession('s', items, 0), result('word:z', true, 1))).toEqual({
      ok: false,
      reason: 'unknown_item',
    })
  })

  it('refuses a second result for an item and keeps the first', () => {
    const first = ok(recordResult(newSession('s', items, 0), result('word:a', true, 1)))

    const second = recordResult(first, result('word:a', false, 2))

    expect(second).toEqual({ ok: false, reason: 'already_answered' })
    expect(first.results).toHaveLength(1)
  })

  it('finishes the session with the score on the last result', () => {
    let session = newSession('s', items, 0)
    session = ok(recordResult(session, result('word:a', true, 1)))
    session = ok(recordResult(session, result('word:b', false, 2)))
    expect(session).toMatchObject({ finishedAt: null, score: null })

    session = ok(recordResult(session, result('word:c', true, 3)))

    expect(session).toMatchObject({ finishedAt: 3, score: 2 })
  })
})

describe('areasToWorkOn', () => {
  it('groups misses by the item they came from and skips misses with no cause', () => {
    const session: PracticeSession = {
      ...newSession('s', items, 0),
      results: [
        { ...result('word:a', false, 1, 'word:c'), missNote: 'note 1', answer: 'x', correctForm: 'y' },
        { ...result('word:b', false, 2, 'word:c'), missNote: 'note 2' },
        result('word:c', false, 3, null),
      ],
    }

    const areas = areasToWorkOn(session)

    expect(areas).toHaveLength(1)
    expect(areas[0].causeItemId).toBe('word:c')
    expect(areas[0].misses).toEqual([
      { testedItemId: 'word:a', missNote: 'note 1', answer: 'x', correctForm: 'y' },
      { testedItemId: 'word:b', missNote: 'note 2', answer: 'given', correctForm: 'expected' },
    ])
  })
})
