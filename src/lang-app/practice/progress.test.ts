import { describe, expect, it, vi } from 'vitest'
import { createWithItems, word } from './fixtures'
import { readProgress } from './progress'
import { createMemoryPracticeStore } from './store'
import { createPracticeTools } from './tools'

vi.mock('../tools/piDefinitions', () => ({ createLanguageTools: () => [] }))

async function setup() {
  const store = createMemoryPracticeStore()
  const session = await createWithItems(store, 'u1', 'kannada', [word('a'), word('b')], 1000)
  const tools = createPracticeTools(() => {}, {
    language: 'kannada',
    sessionId: session.id,
    store: async () => store,
    getUserId: async () => 'u1',
    now: () => 2000,
  })
  const record = tools.find((t) => t.name === 'record_practice_result')!
  const call = (itemId: string) =>
    record.execute('c', { itemId, correct: true, answer: 'x', correctForm: 'x', correction: '', causeItemId: null, missNote: '' } as any)
  return { store, session, call }
}

describe('readProgress', () => {
  it('advances after a recorded result and not after a refused one', async () => {
    const { store, session, call } = await setup()
    expect(await readProgress(store, 'u1', session.id)).toEqual({ answered: 0, size: 2 })

    await call('word:a')
    expect(await readProgress(store, 'u1', session.id)).toEqual({ answered: 1, size: 2 })

    await call('word:z')
    await call('word:a')
    expect(await readProgress(store, 'u1', session.id)).toEqual({ answered: 1, size: 2 })
  })

  it('returns null for another user or an unknown session', async () => {
    const { store, session } = await setup()
    expect(await readProgress(store, 'u2', session.id)).toBeNull()
    expect(await readProgress(store, 'u1', 'nope')).toBeNull()
  })
})
