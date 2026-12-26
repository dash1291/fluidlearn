import { describe, expect, it, vi } from 'vitest'

vi.mock('next/server', () => ({ after: () => {} }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))

import { POST } from './route'

describe('extract-taught route', () => {
  it('401 signed out', async () => {
    const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ language: 'tamil' }) }))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
  })
})
