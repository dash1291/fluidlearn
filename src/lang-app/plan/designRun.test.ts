import { describe, expect, it, vi } from 'vitest'
import { planDesignState, runRoadmapDesign, runUnitDesign, startRoadmap } from './designRun'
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

  it('takes the detail from the shared store when the roadmap has an origin, without expanding', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    await store.saveRoadmap('u', 'kannada', 'a1', { ...roadmap, origin: { goalId: 'travel', levelId: 'beginner' } }, 0)
    const expand = vi.fn()
    const sharedUnit = vi.fn().mockResolvedValue(detail)

    const outcome = await runUnitDesign({ store, expand, sharedUnit }, who, 'm1u1', null)

    expect(outcome).toEqual({ status: 'ready', detail })
    expect(sharedUnit).toHaveBeenCalledWith({ goalId: 'travel', levelId: 'beginner' }, 'm1u1')
    expect(expand).not.toHaveBeenCalled()
    expect((await store.getUnit('u', 'kannada', 'm1u1'))?.detail).toEqual(detail)
  })

  it('expands the unit itself when the roadmap has no origin', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    await store.saveRoadmap('u', 'kannada', 'a1', roadmap, 0)
    const expand = vi.fn().mockResolvedValue(detail)
    const sharedUnit = vi.fn()

    await runUnitDesign({ store, expand, sharedUnit }, who, 'm1u1', null)

    expect(sharedUnit).not.toHaveBeenCalled()
    expect(expand).toHaveBeenCalledTimes(1)
  })

  it('uses the origin of the plan the client sent when no roadmap is stored', async () => {
    const store = createMemoryDesignStore()
    const sharedUnit = vi.fn().mockResolvedValue(detail)

    await runUnitDesign({ store, expand: vi.fn(), sharedUnit }, who, 'm1u1', { ...roadmap, origin: { goalId: 'work', levelId: 'few-words' } } as never)

    expect(sharedUnit).toHaveBeenCalledWith({ goalId: 'work', levelId: 'few-words' }, 'm1u1')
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

describe('startRoadmap', () => {
  const failing = async () => {
    throw new Error('boom')
  }

  it('writes designing, then roadmap with the design', async () => {
    const store = createMemoryDesignStore()
    let during: unknown
    const design = vi.fn(async () => {
      during = (await store.getDesign('u', 'kannada'))?.status
      return roadmap
    })

    expect(await startRoadmap({ store, design }, who, request)).toBe('roadmap')

    expect(during).toBe('designing')
    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'roadmap', roadmap, request })
  })

  it('writes failed when the designer fails', async () => {
    const store = createMemoryDesignStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(await startRoadmap({ store, design: failing }, who, request)).toBe('failed')
    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'failed' })
  })

  it('does not design again while a design is running', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 1000)
    const design = vi.fn(async () => roadmap)

    expect(await startRoadmap({ store, design, now: () => 1000 + 1000 }, who, request)).toBe('running')
    expect(design).not.toHaveBeenCalled()
  })

  it('designs over a stale design', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    const design = vi.fn(async () => roadmap)

    expect(await startRoadmap({ store, design, now: () => STALE_AFTER_MS + 1 }, who, request)).toBe('roadmap')
    expect(design).toHaveBeenCalledTimes(1)
  })

  it('designs over a failed design', async () => {
    const store = createMemoryDesignStore()
    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    await store.failRoadmap('u', 'kannada', 'a1', 'boom', 1)
    const design = vi.fn(async () => roadmap)

    expect(await startRoadmap({ store, design, now: () => 2 }, who, request)).toBe('roadmap')
    expect(design).toHaveBeenCalledTimes(1)
  })

  it('without a request runs the stored request again only for a failed design', async () => {
    const store = createMemoryDesignStore()
    const design = vi.fn(async () => roadmap)
    expect(await startRoadmap({ store, design }, who, null)).toBe('no-design')

    await store.startRoadmap('u', 'kannada', 'a1', request, 0)
    expect(await startRoadmap({ store, design, now: () => 1 }, who, null)).toBe('not-failed')

    await store.failRoadmap('u', 'kannada', 'a1', 'boom', 2)
    expect(await startRoadmap({ store, design, now: () => 3 }, who, null)).toBe('roadmap')
    expect(design).toHaveBeenCalledWith(expect.objectContaining({ goal: request.goal }))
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
