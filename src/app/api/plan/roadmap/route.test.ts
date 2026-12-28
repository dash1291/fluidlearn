import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, activeLearner } from '@/lang-app/memory/contextFixtures'
import { buildMemoryContext } from '@/lang-app/memory/context'

const state = vi.hoisted(() => ({ user: null as { id: string } | null, row: null as unknown }))
const startRoadmap = vi.hoisted(() => vi.fn(async () => 'roadmap'))

vi.mock('@/lang-app/plan/designRun', () => ({ startRoadmap }))
vi.mock('@/lang-app/plan/designer', () => ({ designRoadmap: vi.fn() }))
vi.mock('@/lang-app/plan/designStore', () => ({ createSupabaseDesignStore: () => ({}) }))
vi.mock('@/lang-app/plan/sharedPlans', () => ({ createSupabaseSharedPlanStore: () => ({}), designRoadmapRequest: vi.fn() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => null }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => {
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: state.row }) }
      return chain
    },
  }),
}))

import { POST } from './route'

const post = (body: unknown) =>
  POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))
const designRequest = { goal: 'order food', isDefault: false, level: 'beginner', brief: {} }

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  startRoadmap.mockClear()
  state.user = { id: 'u1' }
  state.row = { data: activeLearner }
})

describe('plan roadmap route', () => {
  it('stores the learner context from the learner row, not the body', async () => {
    const res = await post({ language: 'tamil', request: { ...designRequest, learnerContext: 'FORGED' } })

    expect(res.status).toBe(200)
    const sent = (startRoadmap.mock.calls[0] as unknown[])[2] as { learnerContext: string }
    expect(sent.learnerContext).toBe(buildMemoryContext(activeLearner))
  })

  it('uses a null learner context when there is no row', async () => {
    state.row = null
    await post({ language: 'tamil', request: { ...designRequest, learnerContext: 'FORGED' } })

    expect((startRoadmap.mock.calls[0] as unknown[])[2]).toMatchObject({ learnerContext: null })
  })

  it('does not reject a request whose body learnerContext is oversize', async () => {
    const res = await post({ language: 'tamil', request: { ...designRequest, learnerContext: 'x'.repeat(30000) } })

    expect(res.status).toBe(200)
  })

  it('passes no request on a retry', async () => {
    await post({ language: 'tamil' })

    expect((startRoadmap.mock.calls[0] as unknown[])[2]).toBeNull()
  })

  it('still answers 400 for an invalid request and 401 when signed out', async () => {
    expect((await post({ language: 'tamil', request: { goal: '' } })).status).toBe(400)
    state.user = null
    expect((await post({ language: 'tamil', request: designRequest })).status).toBe(401)
  })
})
