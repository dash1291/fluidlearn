import { describe, expect, it, vi } from 'vitest'
import { planDesignState, runRoadmapDesign, runUnitDesign } from './designRun'
import { createMemoryDesignStore, STALE_AFTER_MS } from './designStore'
import { detail, request, roadmap } from './fixtures'

const who = { userId: 'u', language: 'kannada', languageName: 'Kannada' }

describe('runUnitDesign', () => {
  it('returns a ready unit without designing it again', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', 0)
    await store.saveUnit('u', 'kannada', 'm1u1', detail)
    const expand = vi.fn()

    expect(await runUnitDesign({ store, expand }, who, 'm1u1', null)).toEqual({ status: 'ready', detail })
    expect(expand).not.toHaveBeenCalled()
  })

  it('designs the unit from the stored roadmap and saves it', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    await store.saveRoadmap('u', 'kannada', 'a1', roadmap, 0)
    const expand = vi.fn().mockResolvedValue(detail)

    expect(await runUnitDesign({ store, expand }, who, 'm1u1', null)).toEqual({ status: 'ready', detail })
    expect(expand).toHaveBeenCalledWith(expect.objectContaining({ goal: 'order food' }), expect.anything(), 'm1u1')
    expect((await store.getUnit('u', 'kannada', 'm1u1'))?.status).toBe('ready')
  })

  it('falls back to the plan the client sent when no roadmap is stored', async () => {
    const store = createMemoryDesignStore()
    const expand = vi.fn().mockResolvedValue(detail)

    const outcome = await runUnitDesign({ store, expand }, who, 'm1u2', { ...roadmap, level: 'beginner' } as never)

    expect(outcome.status).toBe('ready')
    expect(expand).toHaveBeenCalledWith(expect.objectContaining({ goal: 'order food' }), expect.anything(), 'm1u2')
  })

  it('marks the unit failed when the designer throws', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    await store.saveRoadmap('u', 'kannada', 'a1', roadmap, 0)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const outcome = await runUnitDesign({ store, expand: async () => { throw new Error('boom') } }, who, 'm1u1', null)

    expect(outcome).toEqual({ status: 'failed' })
    expect((await store.getUnit('u', 'kannada', 'm1u1'))?.status).toBe('failed')
  })

  it('does not design a unit another request is designing', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', Date.now())
    const expand = vi.fn()

    expect(await runUnitDesign({ store, expand }, who, 'm1u1', null)).toEqual({ status: 'designing' })
    expect(expand).not.toHaveBeenCalled()
  })
})

describe('runRoadmapDesign', () => {
  it('saves the roadmap under the attempt it started', async () => {
    const store = createMemoryDesignStore()

    expect(await runRoadmapDesign({ store, design: async () => roadmap }, who, request)).toEqual(roadmap)
    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'roadmap', roadmap })
  })

  it('marks the row failed and returns null when the designer throws', async () => {
    const store = createMemoryDesignStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const result = await runRoadmapDesign({ store, design: async () => { throw new Error('boom') } }, who, request)

    expect(result).toBeNull()
    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'failed', error: 'boom' })
  })

  it('drops the unit rows of the roadmap it replaces', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', 0)

    await runRoadmapDesign({ store, design: async () => roadmap }, who, request)

    expect(await store.listUnits('u', 'kannada')).toEqual([])
  })
})

describe('planDesignState', () => {
  it('reports a stale designing roadmap as failed', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)

    const state = planDesignState(await store.getDesign('u', 'kannada'), [], STALE_AFTER_MS + 1)

    expect(state.status).toBe('failed')
  })
})
