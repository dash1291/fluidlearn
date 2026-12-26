import { beforeEach, describe, expect, it, vi } from 'vitest'


const { getUser, from, load } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), load: vi.fn() }))

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser }, from }) }))
vi.mock('@/lang-app/learn/bootstrap', async () => {
  const actual = await vi.importActual<typeof import('@/lang-app/learn/bootstrap')>('@/lang-app/learn/bootstrap')
  return { ...actual, loadLearnBootstrap: load }
})

import { GET } from './route'

const req = (qs: string) => new Request(`http://x/api/learn/bootstrap${qs}`)

describe('GET /api/learn/bootstrap', () => {
  beforeEach(() => {
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } } })
    from.mockReset()
    load.mockReset().mockResolvedValue({ language: 'spanish' })
  })

  it('401 when signed out, with no read', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const res = await GET(req('?language=spanish'))
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(load).not.toHaveBeenCalled()
    expect(from).not.toHaveBeenCalled()
  })

  it('400 when language is missing', async () => {
    const res = await GET(req(''))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Unsupported language' })
    expect(load).not.toHaveBeenCalled()
  })

  it('400 when language is unsupported', async () => {
    const res = await GET(req('?language=klingon'))
    expect(res.status).toBe(400)
    expect(load).not.toHaveBeenCalled()
  })

  it('200 with the function result, passing practiceSession', async () => {
    const res = await GET(req('?language=spanish&practiceSession=s1'))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ language: 'spanish' })
    expect(load).toHaveBeenCalledWith(expect.anything(), 'u1', 'spanish', 's1')
  })
})
