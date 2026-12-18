import { describe, expect, it } from 'vitest'
import { createWithItems, word } from './fixtures'
import { createMemoryPracticeStore, fromRow } from './store'

describe('practice store', () => {
  it('save leaves messages to saveMessages', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)
    await store.saveMessages('u1', session.id, [{ role: 'user', content: 'hi' }])

    await store.save('u1', { ...session, messages: [], finishedAt: 1, score: 0 })

    expect(await store.getById('u1', session.id)).toMatchObject({
      messages: [{ role: 'user', content: 'hi' }],
      finishedAt: 1,
    })
  })

  it('finds no session for an id that is not a uuid', async () => {
    expect(await createMemoryPracticeStore().getById('u1', 'not-a-uuid')).toBeNull()
  })

  it('abandon sets abandonedAt on the user\'s unfinished session and keeps its results', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)

    expect(await store.abandon('u1', session.id, 7)).toBe('abandoned')
    expect(await store.abandon('u1', session.id, 8)).toBe('already_abandoned')
    expect(await store.getById('u1', session.id)).toMatchObject({ abandonedAt: 7, items: [word('a')] })
  })

  it('abandon refuses a finished session', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)
    await store.save('u1', { ...session, finishedAt: 1, score: 0 })

    expect(await store.abandon('u1', session.id, 7)).toBe('finished')
    expect((await store.getById('u1', session.id))!.abandonedAt).toBeNull()
  })

  it('abandon refuses another user\'s session', async () => {
    const store = createMemoryPracticeStore()
    const session = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)

    expect(await store.abandon('u2', session.id, 7)).toBe('not_found')
    expect((await store.getById('u1', session.id))!.abandonedAt).toBeNull()
  })

  it('fromRow reads a row without an abandoned_at key as not abandoned', () => {
    const row = { id: 'i', user_id: 'u', language: 'kannada', created_at: '2026-12-10T00:00:00Z', finished_at: null, items: [], results: [], messages: [], score: null }

    expect(fromRow(row).abandonedAt).toBeNull()
    expect(fromRow({ ...row, abandoned_at: '2026-12-11T00:00:00Z' }).abandonedAt).toBe(Date.parse('2026-12-11T00:00:00Z'))
  })
})
