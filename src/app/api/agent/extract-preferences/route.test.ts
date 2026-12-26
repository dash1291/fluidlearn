import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()
const completeSimple = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}))
vi.mock('@earendil-works/pi-ai', () => ({
  completeSimple: (...args: unknown[]) => completeSimple(...args),
}))
vi.mock('@/lang-app/models', () => ({ UTILITY_MODEL: { provider: 'test' } }))

import { POST } from './route'

describe('POST /api/agent/extract-preferences', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    getUser.mockReset()
    completeSimple.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('answers 401 when signed out, without reading the body or calling the model', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const json = vi.fn()
    const res = await POST({ json } as unknown as Request)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(json).not.toHaveBeenCalled()
    expect(completeSimple).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns { preferences } when signed in', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    completeSimple.mockResolvedValue({ stopReason: 'stop', content: [{ type: 'text', text: '- romanised script' }] })
    const res = await POST({
      json: async () => ({
        newMessages: [{ role: 'user', content: 'use romanised script' }],
        existingPreferences: null,
        languageName: 'Kannada',
      }),
    } as unknown as Request)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ preferences: '- romanised script' })
    expect(completeSimple).toHaveBeenCalledTimes(1)
  })
})
