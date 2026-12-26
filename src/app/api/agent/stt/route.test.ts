import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}))

import { POST } from './route'

describe('POST /api/agent/stt', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    getUser.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('answers 401 when signed out, without reading the body or calling Groq', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const formData = vi.fn()
    const res = await POST({ formData } as unknown as Request)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(formData).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns the transcription when signed in', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: 'namaste' }), { status: 200 }))
    const form = new FormData()
    form.append('audio', new Blob(['x'], { type: 'audio/webm' }))
    form.append('language', 'kn')
    const res = await POST({ formData: async () => form } as unknown as Request)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/json')
    expect(await res.json()).toEqual({ text: 'namaste' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
