import { describe, expect, it } from 'vitest'
import type { CompactionRecord } from './compactions'
import { itemKey, selectPracticeItems } from './select'
import type { PracticeItem, PracticeResult, PracticeSession } from './types'

const DAY = 86_400_000
const NOW = 1_000 * DAY
const names = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)

const compaction = (createdAt: number, texts: string[]): CompactionRecord => ({
  createdAt,
  extract: { items: texts.map((text) => ({ kind: 'word' as const, text, meaning: `${text} in English` })) },
})

const wordItem = (id: string, word: string, sourceKey?: string): PracticeItem => ({
  id,
  kind: 'word',
  word,
  translation: 'x',
  ...(sourceKey ? { sourceKey } : {}),
})

const answered = (itemId: string, at: number, correct = true): PracticeResult => ({
  itemId,
  correct,
  answer: 'a',
  correctForm: 'a',
  correction: '',
  causeItemId: null,
  missNote: '',
  at,
})

function session(id: string, startedAt: number, practised: string[], extra: Partial<PracticeSession> = {}): PracticeSession {
  const items = practised.map((key, i) => wordItem(`item-${i + 1}`, key, key))
  return {
    id,
    items,
    results: items.map((item, i) => answered(item.id, startedAt + i)),
    messages: [],
    startedAt,
    finishedAt: startedAt + 100,
    abandonedAt: null,
    score: items.length,
    ...extra,
  }
}

function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const pick = (args: { compactions: CompactionRecord[]; sessions?: PracticeSession[]; random?: () => number }) =>
  selectPracticeItems({ sessions: [], currentSessionId: 'current', now: NOW, random: seeded(1), ...args })

const keys = (items: PracticeItem[]) => items.map((i) => i.sourceKey)

describe('itemKey', () => {
  it('trims, lowercases, removes accents, collapses spaces and drops trailing .?!', () => {
    expect(itemKey('  Vaṇakkam ')).toBe('vanakkam')
    expect(itemKey('Veetukku   vaa?!')).toBe('veetukku vaa')
    expect(itemKey('Nandri.')).toBe('nandri')
  })
})

describe('selectPracticeItems', () => {
  it('puts never-practised items first, oldest compaction first, extract order within a compaction', () => {
    const items = pick({
      compactions: [compaction(20, ['c', 'd']), compaction(10, ['a', 'b']), compaction(30, ['e'])],
    })

    expect(keys(items)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(items.map((i) => i.id)).toEqual(['item-1', 'item-2', 'item-3', 'item-4', 'item-5'])
  })

  it('takes 6 new and 4 review items when both pools are large', () => {
    const fresh = names('n', 10)
    const old = names('o', 10)
    const items = pick({
      compactions: [compaction(1, old), compaction(2, fresh)],
      sessions: [session('s1', 100, old), session('s2', 200, ['x'])],
    })

    expect(keys(items).slice(0, 6)).toEqual(['n1', 'n2', 'n3', 'n4', 'n5', 'n6'])
    expect(keys(items).slice(6).every((k) => k!.startsWith('o'))).toBe(true)
    expect(items).toHaveLength(10)
  })

  it('leaves out of review the items with a result in the most recent session', () => {
    const old = names('o', 8)
    const items = pick({
      compactions: [compaction(1, [...old, ...names('n', 6)])],
      sessions: [session('s1', 100, old.slice(0, 4)), session('s2', 200, old.slice(4))],
    })

    const review = keys(items).filter((k) => k!.startsWith('o'))
    expect(review).toHaveLength(4)
    expect(review.every((k) => ['o1', 'o2', 'o3', 'o4'].includes(k!))).toBe(true)
  })

  it('fills from review up to 10 when the new pool has only 2', () => {
    const old = names('o', 12)
    const items = pick({
      compactions: [compaction(1, old), compaction(2, ['n1', 'n2'])],
      sessions: [session('s1', 100, old), session('s2', 200, ['x'])],
    })

    expect(keys(items).slice(0, 2)).toEqual(['n1', 'n2'])
    expect(items).toHaveLength(10)
  })

  it('fills from new up to 10 when the review pool is short', () => {
    const items = pick({
      compactions: [compaction(1, ['o1', 'o2']), compaction(2, names('n', 12))],
      sessions: [session('s1', 100, ['o1', 'o2']), session('s2', 200, ['x'])],
    })

    expect(items).toHaveLength(10)
    expect(keys(items).filter((k) => k!.startsWith('n'))).toHaveLength(8)
    expect(keys(items).filter((k) => k!.startsWith('o'))).toHaveLength(2)
  })

  it('uses the last-session items rather than return nothing when nothing else is left', () => {
    const all = names('o', 6)
    const items = pick({
      compactions: [compaction(1, all)],
      sessions: [session('s1', 100, all)],
    })

    expect(keys(items).sort()).toEqual(all)
  })

  it('tops up from the last session when new and review give 7: 10 items, the 3 extra from the last session', () => {
    const items = pick({
      compactions: [compaction(1, [...names('o', 3), ...names('l', 5)]), compaction(2, names('n', 4))],
      sessions: [session('s1', 100, names('o', 3)), session('s2', 200, names('l', 5))],
    })

    expect(items).toHaveLength(10)
    expect(keys(items).slice(0, 4)).toEqual(['n1', 'n2', 'n3', 'n4'])
    expect(keys(items).slice(4, 7)).toHaveLength(3)
    expect(keys(items).slice(4, 7).every((k) => k!.startsWith('o'))).toBe(true)
    expect(keys(items).slice(7).every((k) => k!.startsWith('l'))).toBe(true)
  })

  it('gives a review slot to a past-due item before a not-due one', () => {
    const stale = names('s', 4)
    const fresh = names('f', 4)
    const items = pick({
      compactions: [compaction(1, [...stale, ...fresh, 'x'])],
      sessions: [
        session('s1', NOW - 10 * DAY, stale),
        session('s2', NOW - 1000, fresh),
        session('s3', NOW - 500, ['x']),
      ],
    })

    expect(keys(items).slice(0, 4).sort()).toEqual(stale)
  })

  it('gives a review slot to a recently missed not-due item before a clean not-due one', () => {
    const missed = names('m', 4)
    const clean = names('c', 4)
    const missedSession = session('s1', NOW - 2000, missed)
    missedSession.results = missedSession.results.map((r) => ({ ...r, correct: false, missNote: 'slip' }))
    const items = pick({
      compactions: [compaction(1, [...missed, ...clean, 'x'])],
      sessions: [missedSession, session('s2', NOW - 1000, clean), session('s3', NOW - 500, ['x'])],
    })

    expect(keys(items).slice(0, 4).sort()).toEqual(missed)
  })

  it('counts "Nandri" and "nandri." once, learned at the earliest compaction', () => {
    const items = pick({
      compactions: [compaction(20, ['nandri.', 'x1']), compaction(10, ['Nandri', 'x2', 'x3', 'x4', 'x5'])],
    })

    expect(keys(items)).toEqual(['nandri', 'x2', 'x3', 'x4', 'x5', 'x1'])
    expect(items[0]).toMatchObject({ word: 'Nandri' })
  })

  it('matches old sessions without sourceKey by the normalised word or pattern', () => {
    const old: PracticeSession = {
      ...session('s1', 100, []),
      items: [
        wordItem('item-1', 'Nandri.'),
        { id: 'item-2', kind: 'pattern', pattern: 'Enna  Peyar?', meaning: 'm', examples: [] },
      ],
      results: [answered('item-1', 101), answered('item-2', 102)],
    }
    const items = pick({
      compactions: [compaction(1, ['nandri', 'enna peyar', 'a', 'b', 'c'])],
      sessions: [old, session('s2', 200, ['zz'])],
    })

    expect(keys(items).slice(0, 3)).toEqual(['a', 'b', 'c'])
    expect(keys(items).slice(3).sort()).toEqual(['enna peyar', 'nandri'])
  })

  it('counts results of an abandoned session but not items declared without a result', () => {
    const abandoned = session('s1', 100, ['p1', 'p2'], { finishedAt: null, abandonedAt: 150, score: null })
    abandoned.items.push(wordItem('item-3', 'p3', 'p3'))
    const items = pick({
      compactions: [compaction(1, ['p1', 'p2', 'p3', 'a', 'b'])],
      sessions: [abandoned],
    })

    expect(keys(items).slice(0, 3).sort()).toEqual(['a', 'b', 'p3'])
  })

  it('ignores the current session and unfinished sessions', () => {
    const current = session('current', 100, ['a'])
    const open = session('s2', 120, ['b'], { finishedAt: null })
    const items = pick({ compactions: [compaction(1, ['a', 'b', 'c', 'd', 'e'])], sessions: [current, open] })

    expect(keys(items)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  describe('session size follows the pool', () => {
    const mixed = (poolSize: number, practisedCount: number) => {
      const all = names('p', poolSize)
      const old = all.slice(0, practisedCount)
      return {
        compactions: [compaction(1, all)],
        sessions: [session('s1', 100, old), session('s2', 200, ['elsewhere'])],
      }
    }
    const split = (items: PracticeItem[], practised: number) => {
      const reviewed = items.filter((i) => Number(i.sourceKey!.slice(1)) <= practised).length
      return { newCount: items.length - reviewed, reviewCount: reviewed }
    }

    it('keeps 6 new and 4 review for a pool of 12', () => {
      const items = pick(mixed(12, 6))
      expect(items).toHaveLength(10)
      expect(split(items, 6)).toEqual({ newCount: 6, reviewCount: 4 })
    })

    it('gives 3 new and 2 review for a pool of 5', () => {
      const items = pick(mixed(5, 2))
      expect(items).toHaveLength(5)
      expect(split(items, 2)).toEqual({ newCount: 3, reviewCount: 2 })
    })

    it('uses the whole pool of 4 and of 1', () => {
      expect(pick({ compactions: [compaction(1, names('p', 4))] })).toHaveLength(4)
      expect(keys(pick({ compactions: [compaction(1, ['solo'])] }))).toEqual(['solo'])
    })

    it('returns no items for an empty pool', () => {
      expect(pick({ compactions: [] })).toEqual([])
      expect(pick({ compactions: [{ createdAt: 1, extract: null }] })).toEqual([])
    })

    it('fills 7 from new items alone and from review items alone', () => {
      const onlyNew = pick({ compactions: [compaction(1, names('p', 7))] })
      expect(onlyNew).toHaveLength(7)

      const all = names('p', 7)
      const onlyReview = pick({
        compactions: [compaction(1, all)],
        sessions: [session('s1', 100, all), session('s2', 200, ['elsewhere'])],
      })
      expect(onlyReview).toHaveLength(7)
      expect(new Set(keys(onlyReview))).toEqual(new Set(all))
    })
  })

  it('gives the same review picks for the same seed', () => {
    const old = names('o', 20)
    const args = { compactions: [compaction(1, old)], sessions: [session('s1', 100, old)] }

    const first = keys(pick({ ...args, random: seeded(7) }))
    const again = keys(pick({ ...args, random: seeded(7) }))
    const other = keys(pick({ ...args, random: seeded(8) }))

    expect(again).toEqual(first)
    expect(other).not.toEqual(first)
  })

  it('maps a pattern to a pattern item and other kinds to word items', () => {
    const items = pick({
      compactions: [
        {
          createdAt: 1,
          extract: {
            items: [
              { kind: 'pattern', text: 'verb + aa', meaning: 'question' },
              { kind: 'phrase', text: 'Eppadi irukkeenga', romanized: 'eppadi irukkeenga', meaning: 'How are you' },
              ...['a', 'b', 'c'].map((text) => ({ kind: 'verb_form' as const, text, meaning: 'm' })),
            ],
          },
        },
      ],
    })

    expect(items[0]).toEqual({ id: 'item-1', kind: 'pattern', pattern: 'verb + aa', meaning: 'question', examples: [], sourceKey: 'verb + aa' })
    expect(items[1]).toEqual({
      id: 'item-2',
      kind: 'word',
      word: 'Eppadi irukkeenga',
      translation: 'How are you',
      pronunciation: 'eppadi irukkeenga',
      sourceKey: 'eppadi irukkeenga',
    })
    expect(items[2]).toMatchObject({ kind: 'word', word: 'a' })
  })
})
