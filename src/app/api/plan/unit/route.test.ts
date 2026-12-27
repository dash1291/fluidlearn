import { beforeEach, describe, expect, it, vi } from 'vitest'
import { activeLearner } from '@/lang-app/memory/contextFixtures'

const state = vi.hoisted(() => ({ user: null as { id: string } | null, row: null as unknown }))
const runUnitDesign = vi.hoisted(() => vi.fn(async () => ({ status: 'designing' })))

vi.mock('@/lang-app/plan/designRun', () => ({ runUnitDesign }))
vi.mock('@/lang-app/plan/designer', () => ({ expandUnit: vi.fn() }))
vi.mock('@/lang-app/plan/designStore', () => ({ createSupabaseDesignStore: () => ({}) }))
vi.mock('@/lang-app/plan/sharedPlans', () => ({
  createSupabaseSharedPlanStore: () => ({}),
  ensureUnit: vi.fn(),
  sharedProfile: vi.fn(),
}))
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

const post = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(() => {
  runUnitDesign.mockClear()
  state.user = { id: 'u1' }
  state.row = { data: activeLearner }
})

describe('plan unit route', () => {
  it('falls back to the learner row plan, not the body plan', async () => {
    await post({ language: 'tamil', unitId: 'm2u1', plan: { goal: 'FORGED', milestones: [] } })

    expect((runUnitDesign.mock.calls[0] as unknown[])[3]).toBe(activeLearner.learningPlan)
  })

  it('has no fallback plan when the learner has no row', async () => {
    state.row = null
    await post({ language: 'tamil', unitId: 'm2u1', plan: { goal: 'FORGED', milestones: [] } })

    expect((runUnitDesign.mock.calls[0] as unknown[])[3]).toBeNull()
  })

  it('answers 401 when signed out without reading a row', async () => {
    state.user = null
    expect((await post({ language: 'tamil', unitId: 'm2u1' })).status).toBe(401)
    expect(runUnitDesign).not.toHaveBeenCalled()
  })
})
