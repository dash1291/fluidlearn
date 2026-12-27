import { beforeEach, describe, expect, it, vi } from 'vitest'


const { getUser, load } = vi.hoisted(() => ({ getUser: vi.fn(), load: vi.fn() }))

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lang-app/practice/bootstrap', () => ({ loadPracticeBootstrap: load }))

import { POST } from './route'

const req = (body: unknown) =>
  new Request('http://x/api/practice/session', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })

describe('POST /api/practice/session', () => {
  beforeEach(() => {
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockReset().mockResolvedValue({ sessionId: 's1', initialSize: 10 })
  })

  it('401 when signed out and the loader is not called', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const res = await POST(req({ language: 'spanish' }))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(load).not.toHaveBeenCalled()
  })

  it('400 on a bad or missing language and on a bad body', async () => {
    for (const body of [{ language: 'klingon' }, {}, 'not json']) {
      const res = await POST(req(body))
      expect(res.status).toBe(400)
      expect(await res.json()).toEqual({ error: 'Unsupported language' })
    }
    expect(load).not.toHaveBeenCalled()
  })

  it('200 with the bootstrap', async () => {
    const res = await POST(req({ language: 'spanish' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ sessionId: 's1', initialSize: 10 })
    expect(load).toHaveBeenCalledWith(expect.anything(), 'u1', 'spanish')
  })

  it('200 with size 0 when there are too few items', async () => {
    load.mockResolvedValue({ sessionId: 's2', initialSize: 0 })
    const res = await POST(req({ language: 'spanish' }))
    expect(res.status).toBe(200)
    expect((await res.json()).initialSize).toBe(0)
  })

  it('200 with { empty: true } when there is nothing to practise', async () => {
    load.mockResolvedValue({ empty: true, initialTotalSeconds: 9 })
    const res = await POST(req({ language: 'spanish' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ empty: true, initialTotalSeconds: 9 })
  })

  it('401 when the resolver reports unauthenticated', async () => {
    load.mockResolvedValue(null)
    expect((await POST(req({ language: 'spanish' }))).status).toBe(401)
  })
})
