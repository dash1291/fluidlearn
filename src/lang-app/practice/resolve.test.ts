import { describe, expect, it } from 'vitest'
import { resolveSession } from './resolve'
import { createMemoryPracticeStore } from './store'
import { createWithItems, word } from './fixtures'

const args = (store: ReturnType<typeof createMemoryPracticeStore>) => ({ store, userId: 'u1', language: 'kannada', now: 10 })

describe('resolveSession', () => {
  it('creates a new row with no items when there is no unfinished session', async () => {
    const store = createMemoryPracticeStore()

    const out = await resolveSession(args(store))

    expect(out).toMatchObject({ status: 'ready', resumed: false, session: { items: [], results: [], finishedAt: null } })
    expect(store.sessions.size).toBe(1)
  })

  it('resumes an unfinished session that has declared items', async () => {
    const store = createMemoryPracticeStore()
    const open = await createWithItems(store, 'u1', 'kannada', [word('w0')], 5)

    const out = await resolveSession(args(store))

    expect(out).toMatchObject({ status: 'ready', resumed: true, session: { id: open.id } })
    expect(store.sessions.size).toBe(1)
  })

  it('reuses an unfinished itemless session with empty messages and creates no new row', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)
    await store.saveMessages('u1', empty.id, [{ role: 'user', content: 'hi' }])

    const out = await resolveSession(args(store))

    expect(out).toMatchObject({ status: 'ready', resumed: false, session: { id: empty.id, messages: [] } })
    expect((await store.getById('u1', empty.id))!.messages).toEqual([])
    expect(store.sessions.size).toBe(1)
  })

  it('skips an abandoned session with items and creates a new row', async () => {
    const store = createMemoryPracticeStore()
    const stuck = await createWithItems(store, 'u1', 'kannada', [word('w0')], 5)
    await store.abandon('u1', stuck.id, 6)

    const out = await resolveSession(args(store))

    expect(out).toMatchObject({ status: 'ready', resumed: false, session: { items: [], abandonedAt: null } })
    expect(out.status === 'ready' && out.session.id).not.toBe(stuck.id)
    expect(store.sessions.size).toBe(2)
  })

  it('skips an abandoned itemless session too', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)
    await store.abandon('u1', empty.id, 6)

    const out = await resolveSession(args(store))

    expect(out.status === 'ready' && out.session.id).not.toBe(empty.id)
    expect(store.sessions.size).toBe(2)
  })
})
