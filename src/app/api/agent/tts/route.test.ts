import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}))

import { GET } from './route'

describe('GET /api/agent/tts', () => {
  const fetchMock = vi.fn()
  const request = () => new NextRequest('http://localhost/api/agent/tts?text=hello&lang=kn')

  beforeEach(() => {
    getUser.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('answers 401 when signed out, without calling Google', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const res = await GET(request())
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns audio/mpeg when signed in', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
    const res = await GET(request())
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('audio/mpeg')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
