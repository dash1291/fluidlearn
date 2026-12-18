import { describe, expect, it } from 'vitest'
import { abandonSession } from './abandon'
import { createWithItems, word } from './fixtures'
import { createMemoryPracticeStore } from './store'

describe('abandonSession', () => {
  it('answers 404 for another user\'s session', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)

    expect(await abandonSession(store, 'u2', session.id, 5)).toBe(404)
  })

  it('answers 404 for an unknown session', async () => {
    expect(await abandonSession(createMemoryPracticeStore(), 'u1', crypto.randomUUID(), 5)).toBe(404)
  })

  it('answers 409 for a finished session', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)
    await store.save('u1', { ...session, finishedAt: 1, score: 0 })

    expect(await abandonSession(store, 'u1', session.id, 5)).toBe(409)
  })

  it('answers 200 and sets abandonedAt, and 200 again when already abandoned', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)

    expect(await abandonSession(store, 'u1', session.id, 5)).toBe(200)
    expect((await store.getById('u1', session.id))!.abandonedAt).toBe(5)
    expect(await abandonSession(store, 'u1', session.id, 6)).toBe(200)
    expect((await store.getById('u1', session.id))!.abandonedAt).toBe(5)
  })
})
