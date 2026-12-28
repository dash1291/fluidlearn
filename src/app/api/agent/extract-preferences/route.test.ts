import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyMemoryData } from '@/lang-app/memory/progress'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  row: null as any,
  upserts: [] as { row: any }[],
  reply: '- romanised',
  prompts: [] as string[],
}))

vi.mock('@earendil-works/pi-ai', async importOriginal => ({
  ...(await importOriginal<typeof import('@earendil-works/pi-ai')>()),
  completeSimple: async (_m: unknown, ctx: { messages: { content: string }[] }) => {
    state.prompts.push(ctx.messages[0].content)
    return { stopReason: 'stop', content: [{ type: 'text', text: state.reply }] }
  },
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
const body = { language: 'tamil', languageName: 'Tamil', newMessages: [{ role: 'user', content: 'use romanisation please' }] }

beforeEach(() => {
  state.user = { id: 'u1' }
  state.row = { ...emptyMemoryData(), userPreferences: '- formal' }
  state.upserts = []
  state.prompts = []
  state.reply = '- romanised'
})

describe('extract-preferences route', () => {
  it('reads the existing preferences from the row, ignoring the body, and writes the result', async () => {
    const res = await post({ ...body, existingPreferences: 'FORGED' })
    expect(await res.json()).toEqual({ preferences: '- romanised' })
    expect(state.prompts[0]).toContain('- formal')
    expect(state.prompts[0]).not.toContain('FORGED')
    expect(state.upserts[0].row.data.userPreferences).toBe('- romanised')
  })

  it('returns the stored preferences without a model call when the turn has no learner text', async () => {
    const res = await post({ ...body, newMessages: [] })
    expect(await res.json()).toEqual({ preferences: '- formal' })
    expect(state.prompts).toEqual([])
    expect(state.upserts).toEqual([])
  })

  it('writes nothing when nothing was extracted or nothing changed', async () => {
    state.reply = ''
    await post(body)
    state.reply = '- formal'
    await post(body)
    expect(state.upserts).toEqual([])
  })

  it('answers 401 when signed out, without reading the body, calling the model or writing', async () => {
    state.user = null
    const json = vi.fn()
    const res = await POST({ json } as unknown as Request)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(json).not.toHaveBeenCalled()
    expect(state.prompts).toEqual([])
    expect(state.upserts).toEqual([])
  })
})
