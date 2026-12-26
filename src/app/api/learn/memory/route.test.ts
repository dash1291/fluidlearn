import { beforeEach, describe, expect, it, vi } from 'vitest'
import { activeLearner } from '@/lang-app/memory/contextFixtures'
import { emptyMemoryData } from '@/lang-app/memory/progress'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  row: null as unknown,
  readError: null as unknown,
  upserts: [] as { row: unknown; options: unknown }[],
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: state.row ? { data: state.row } : null, error: state.readError }),
      upsert: async (row: unknown, options: unknown) => {
        state.upserts.push({ row, options })
        return { error: null }
      },
    }
    return { auth: { getUser: async () => ({ data: { user: state.user } }) }, from: () => chain }
  },
}))

import { GET, PUT } from './route'

const get = (qs = '?language=tamil') => GET(new Request(`http://x/api/learn/memory${qs}`))
const put = (body: unknown) => PUT(new Request('http://x', { method: 'PUT', body: JSON.stringify(body) }))
const newer = { ...activeLearner, lastSessionDate: Date.now() * 2 }

beforeEach(() => {
  state.user = { id: 'u1' }
  state.row = activeLearner
  state.upserts = []
  state.readError = null
})

describe('GET /api/learn/memory', () => {
  it('401 signed out', async () => {
    state.user = null
    expect((await get()).status).toBe(401)
  })

  it('400 for a missing or unknown language', async () => {
    expect((await get('')).status).toBe(400)
    expect((await get('?language=klingon')).status).toBe(400)
  })

  it('500 when the read fails', async () => {
    state.readError = { message: 'down' }
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await get()).status).toBe(500)
  })

  it('200 with the blob, or null without a row', async () => {
    expect(await (await get()).json()).toEqual(activeLearner)
    state.row = null
    expect(await (await get()).json()).toBeNull()
  })
})

describe('PUT /api/learn/memory', () => {
  it('401 signed out and writes nothing', async () => {
    state.user = null
    expect((await put({ language: 'tamil', data: newer })).status).toBe(401)
    expect(state.upserts).toEqual([])
  })

  it('400 for a bad language or a body that is not a memory blob', async () => {
    expect((await put({ language: 'klingon', data: newer })).status).toBe(400)
    expect((await put({ language: 'tamil', data: { words: {} } })).status).toBe(400)
    expect((await put({ language: 'tamil', data: 'x' })).status).toBe(400)
    expect(state.upserts).toEqual([])
  })

  it('accepts a strictly newer blob and writes it', async () => {
    const res = await put({ language: 'tamil', data: newer })
    expect(await res.json()).toEqual({ accepted: true })
    expect(state.upserts).toEqual([
      { row: { user_id: 'u1', language: 'tamil', data: newer }, options: { onConflict: 'user_id,language' } },
    ])
  })

  it('rejects an equal or older blob and writes nothing', async () => {
    expect(await (await put({ language: 'tamil', data: activeLearner })).json()).toEqual({ accepted: false })
    state.row = newer
    expect(await (await put({ language: 'tamil', data: activeLearner })).json()).toEqual({ accepted: false })
    expect(state.upserts).toEqual([])
  })

  it('accepts any blob when the row is missing', async () => {
    state.row = null
    expect(await (await put({ language: 'tamil', data: emptyMemoryData() })).json()).toEqual({ accepted: true })
    expect(state.upserts).toHaveLength(1)
  })
})
