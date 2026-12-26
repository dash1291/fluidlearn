import { describe, expect, it } from 'vitest'
import { resolveSession } from './resolve'
import { createMemoryPracticeStore } from './store'
import type { CompactionRecord } from './compactions'
import { createWithItems, word } from './fixtures'

const taught = (n: number): CompactionRecord => ({
  createdAt: 1,
  extract: { items: Array.from({ length: n }, (_, i) => ({ kind: 'word' as const, text: `t${i + 1}`, meaning: `m${i + 1}` })) },
})

const args = (store: ReturnType<typeof createMemoryPracticeStore>, compactions: CompactionRecord[] = []) => ({
  store,
  userId: 'u1',
  language: 'kannada',
  now: 10,
  listCompactions: async () => compactions,
  random: () => 0,
})

describe('resolveSession', () => {
  it('returns empty and creates no row when the pool is empty', async () => {
    const store = createMemoryPracticeStore()

    const out = await resolveSession(args(store))

    expect(out).toEqual({ status: 'empty' })
    expect(store.sessions.size).toBe(0)
  })

  it('creates a 3-item session for a pool of 3', async () => {
    const store = createMemoryPracticeStore()

    const out = await resolveSession(args(store, [taught(3)]))

    expect(out.status === 'ready' && out.session.items).toHaveLength(3)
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

    const out = await resolveSession(args(store, [taught(6)]))

    expect(out).toMatchObject({ status: 'ready', resumed: false, session: { id: empty.id, messages: [] } })
    expect((await store.getById('u1', empty.id))!.messages).toEqual([])
    expect(store.sessions.size).toBe(1)
  })

  it('skips an abandoned session with items and creates a new row', async () => {
    const store = createMemoryPracticeStore()
    const stuck = await createWithItems(store, 'u1', 'kannada', [word('w0')], 5)
    await store.abandon('u1', stuck.id, 6)

    const out = await resolveSession(args(store, [taught(6)]))

    expect(out).toMatchObject({ status: 'ready', resumed: false, session: { abandonedAt: null } })
    expect(out.status === 'ready' && out.session.id).not.toBe(stuck.id)
    expect(store.sessions.size).toBe(2)
  })

  it('skips an abandoned itemless session too', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)
    await store.abandon('u1', empty.id, 6)

    const out = await resolveSession(args(store, [taught(6)]))

    expect(out.status === 'ready' && out.session.id).not.toBe(empty.id)
    expect(store.sessions.size).toBe(2)
  })

  it('stores the chosen items on a new row before the tutor starts', async () => {
    const store = createMemoryPracticeStore()

    const out = await resolveSession(args(store, [taught(12)]))

    expect(out.status === 'ready' && out.session.items).toHaveLength(10)
    expect(out.status === 'ready' && out.session.items[0]).toMatchObject({ id: 'item-1', word: 't1', sourceKey: 't1' })
    expect((await store.getById('u1', out.status === 'ready' ? out.session.id : ''))!.items).toHaveLength(10)
  })

  it('stores the chosen items on a reused itemless session', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)

    const out = await resolveSession(args(store, [taught(6)]))

    expect(out.status === 'ready' && out.session.id).toBe(empty.id)
    expect((await store.getById('u1', empty.id))!.items).toHaveLength(6)
  })

  it('returns empty for a reusable itemless session when the pool is empty, leaving its messages', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)
    await store.saveMessages('u1', empty.id, [{ role: 'user', content: 'hi' }])

    const out = await resolveSession(args(store))

    expect(out).toEqual({ status: 'empty' })
    expect((await store.getById('u1', empty.id))!.messages).toHaveLength(1)
  })

  it('does not choose again for a session that already has items', async () => {
    const store = createMemoryPracticeStore()
    const open = await createWithItems(store, 'u1', 'kannada', [word('w0')], 5)

    const out = await resolveSession(args(store, [taught(12)]))

    expect(out.status === 'ready' && out.session.items).toEqual(open.items)
  })

  it('writes nothing when the compactions read rejects', async () => {
    const store = createMemoryPracticeStore()
    const empty = await store.create('u1', 'kannada', 5)

    await expect(
      resolveSession({ ...args(store), listCompactions: async () => { throw new Error('read failed') } }),
    ).rejects.toThrow('read failed')

    expect(store.sessions.size).toBe(1)
    expect((await store.getById('u1', empty.id))!.items).toEqual([])
  })

  it('resumes a session with items without reading compactions', async () => {
    const store = createMemoryPracticeStore()
    const open = await createWithItems(store, 'u1', 'kannada', [word('w0')], 5)

    const out = await resolveSession({ ...args(store), listCompactions: async () => { throw new Error('read failed') } })

    expect(out).toMatchObject({ status: 'ready', resumed: true, session: { id: open.id } })
  })
})
