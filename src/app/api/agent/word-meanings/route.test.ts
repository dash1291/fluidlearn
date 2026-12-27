import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyMemoryData } from '@/lang-app/memory/progress'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  row: null as any,
  upserts: [] as { row: any }[],
  reply: '{}',
}))

vi.mock('@earendil-works/pi-ai', async importOriginal => ({
  ...(await importOriginal<typeof import('@earendil-works/pi-ai')>()),
  completeSimple: async () => ({ content: [{ type: 'text', text: state.reply }] }),
  getEnvApiKey: () => 'k',
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: state.row ? { data: state.row } : null }),
      upsert: async (row: unknown) => {
        state.upserts.push({ row })
        return { error: null }
      },
    }
    return { auth: { getUser: async () => ({ data: { user: state.user } }) }, from: () => chain }
  },
}))

import { POST } from './route'

const post = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))
const body = { language: 'tamil', languageName: 'Tamil', words: ['neeru', 'mane'] }

beforeEach(() => {
  state.user = { id: 'u1' }
  state.row = {
    ...emptyMemoryData(),
    words: {
      neeru: { correctCount: 1, incorrectCount: 0, lastSeen: 1 },
      mane: { correctCount: 1, incorrectCount: 0, lastSeen: 1, meaning: 'house', meaningSource: 'exercise' },
    },
  }
  state.upserts = []
  state.reply = '{"neeru":"water","mane":"home"}'
})

describe('word-meanings route', () => {
  it('returns the meanings and writes the lookup ones to the row, never over an exercise meaning', async () => {
    const res = await post(body)
    expect(await res.json()).toEqual({ meanings: { neeru: 'water', mane: 'home' } })
    const words = state.upserts[0].row.data.words
    expect(words.neeru).toMatchObject({ meaning: 'water', meaningSource: 'lookup' })
    expect(words.mane).toMatchObject({ meaning: 'house', meaningSource: 'exercise' })
  })

  it('writes nothing when nothing changes, or when signed out', async () => {
    state.reply = '{"mane":"home"}'
    await post(body)
    expect(state.upserts).toEqual([])
  })

  it('answers 401 when signed out, without reading the body, calling the model or writing', async () => {
    state.user = null
    state.reply = '{"neeru":"water"}'
    const json = vi.fn()
    const res = await POST({ json } as unknown as Request)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(json).not.toHaveBeenCalled()
    expect(state.upserts).toEqual([])
  })
})
