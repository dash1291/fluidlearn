import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyMemoryData, setPlan } from '@/lang-app/memory/progress'
import { detail, roadmap } from '@/lang-app/plan/fixtures'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  row: null as unknown,
  upserts: [] as { row: any; options: unknown }[],
  design: null as unknown,
  units: [] as unknown[],
}))

vi.mock('@/lang-app/plan/designStore', async importOriginal => ({
  ...(await importOriginal<typeof import('@/lang-app/plan/designStore')>()),
  createSupabaseDesignStore: () => ({
    getDesign: async () => state.design,
    listUnits: async () => state.units,
  }),
}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: state.row ? { data: state.row } : null }),
      upsert: async (row: unknown, options: unknown) => {
        state.upserts.push({ row, options })
        return { error: null }
      },
    }
    return { auth: { getUser: async () => ({ data: { user: state.user } }) }, from: () => chain }
  },
}))

import { GET } from './route'

const get = () => GET(new Request('http://x/api/plan?language=tamil'))
const designRow = { attemptId: 'a', status: 'roadmap', request: {}, roadmap, error: null, startedAt: Date.now() }

beforeEach(() => {
  state.user = { id: 'u1' }
  state.row = emptyMemoryData()
  state.upserts = []
  state.design = designRow
  state.units = []
})

describe('GET /api/plan', () => {
  it('401 signed out', async () => {
    state.user = null
    expect((await get()).status).toBe(401)
    expect(state.upserts).toEqual([])
  })

  it('writes the designed plan into the learner row and returns the state unchanged', async () => {
    const res = await get()
    expect((await res.json()).status).toBe('roadmap')
    expect(state.upserts).toHaveLength(1)
    expect(state.upserts[0].options).toEqual({ onConflict: 'user_id,language' })
    expect(state.upserts[0].row.data.learningPlan.goal).toBe('order food')
  })

  it('writes the detail of a ready unit', async () => {
    state.row = setPlan(emptyMemoryData(), roadmap)
    state.units = [{ unitId: 'm1u1', status: 'ready', detail, startedAt: Date.now() }]
    await get()
    expect(state.upserts[0].row.data.learningPlan.milestones[0].units[0].detail).toEqual(detail)
  })

  it('writes nothing when the row already has the plan and detail', async () => {
    state.row = setPlan(emptyMemoryData(), roadmap)
    await get()
    expect(state.upserts).toEqual([])
  })

  it('writes nothing when there is no design', async () => {
    state.design = null
    await get()
    expect(state.upserts).toEqual([])
  })
})
