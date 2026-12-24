import { describe, expect, it, vi } from 'vitest'
import { STALE_AFTER_MS } from './designStore'
import type { DesignRequest } from './designStore'
import { startRoadmap } from './designRun'
import { findGoalOption, findLevelOption } from './options'
import { createMemoryDesignStore } from './designStore'
import { createMemorySharedPlanStore, ensureRoadmap, ensureUnit, designRoadmapRequest, sharedProfile } from './sharedPlans'
import { validateRoadmap } from './validatePlan'

const key = { language: 'kannada', goalId: 'travel', levelId: 'beginner' }
const unit = (id: string, title: string) => ({ id, title, objectives: ['o'], masteryCriteria: ['m'] })
const rawRoadmap = {
  pronunciationRules: [],
  cultureNotes: [],
  milestones: [
    { id: 'm1', title: 'Basics', description: 'a', units: [unit('m1u1', 'Greetings'), unit('m1u2', 'Ordering')] },
    { id: 'm2', title: 'Moving', description: 'b', units: [unit('m2u1', 'Directions')] },
  ],
}
const checkedRoadmap = validateRoadmap(rawRoadmap, sharedProfile(key)!, 'test')
if (!checkedRoadmap.ok) throw new Error(checkedRoadmap.errors.join('; '))
const roadmap = checkedRoadmap.value
const phrase = (n: string) => ({ native: n, romanized: n, english: n })
const detail = {
  goalPhrases: [phrase('a'), phrase('b'), phrase('c')],
  grammar: [],
  vocabulary: [],
  productionTasks: ['x', 'y', 'z'],
  dialogue: [],
  exerciseProgression: ['p', 'q', 'r'],
  pitfalls: [],
  uncertainties: [],
}
const tick = () => new Promise<void>(resolve => setTimeout(resolve, 1))

describe('ensureRoadmap', () => {
  it('designs a combination once when it is requested twice', async () => {
    const store = createMemorySharedPlanStore()
    const design = vi.fn().mockResolvedValue(roadmap)

    const first = await ensureRoadmap({ store, design }, key, 'Kannada')
    const second = await ensureRoadmap({ store, design }, key, 'Kannada')

    expect(design).toHaveBeenCalledTimes(1)
    expect(second).toEqual(first)
  })

  it('designs once for two concurrent requests and gives both the same roadmap', async () => {
    const store = createMemorySharedPlanStore()
    let release!: () => void
    const gate = new Promise<void>(resolve => (release = resolve))
    const design = vi.fn(async () => {
      await gate
      return roadmap
    })

    const both = Promise.all([
      ensureRoadmap({ store, design, sleep: tick }, key, 'Kannada'),
      ensureRoadmap({ store, design, sleep: tick }, key, 'Kannada'),
    ])
    setTimeout(release, 10)
    const [a, b] = await both

    expect(design).toHaveBeenCalledTimes(1)
    expect(a).toEqual(roadmap)
    expect(b).toEqual(roadmap)
  })

  it('passes the designer the shared profile with no brief and no learner context', async () => {
    const store = createMemorySharedPlanStore()
    const design = vi.fn().mockResolvedValue(roadmap)

    await ensureRoadmap({ store, design }, key, 'Kannada')

    expect(design).toHaveBeenCalledWith({
      language: 'kannada',
      languageName: 'Kannada',
      goal: expect.stringContaining('trip'),
      isDefault: false,
      level: 'Complete beginner with no prior study.',
      brief: {},
      learnerContext: null,
    })
  })

  it('marks the row failed when the designer fails, and the next caller takes it over', async () => {
    const store = createMemorySharedPlanStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const design = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(roadmap)

    await expect(ensureRoadmap({ store, design }, key, 'Kannada')).rejects.toThrow('boom')
    expect((await store.getRoadmap(key))?.status).toBe('failed')
    expect(await ensureRoadmap({ store, design }, key, 'Kannada')).toEqual(roadmap)
    expect(design).toHaveBeenCalledTimes(2)
  })

  it('does not store a designed roadmap with a repeated unit id, and a valid design then replaces the failed row', async () => {
    const store = createMemorySharedPlanStore()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const repeated = { ...roadmap, milestones: [{ ...roadmap.milestones[0], units: [roadmap.milestones[0].units[0], roadmap.milestones[0].units[0]] }, roadmap.milestones[1]] }
    const design = vi.fn().mockResolvedValueOnce(repeated).mockResolvedValue(roadmap)

    await expect(ensureRoadmap({ store, design }, key, 'Kannada')).rejects.toThrow('m1u1 is used more than once')
    expect(await store.getRoadmap(key)).toMatchObject({ status: 'failed', roadmap: null })
    expect(await ensureRoadmap({ store, design }, key, 'Kannada')).toEqual(roadmap)
    expect((await store.getRoadmap(key))?.status).toBe('ready')
  })

  it('lets exactly one of two callers take over a failed claim', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, 0)
    await store.failRoadmap(key)

    const claims = await Promise.all([store.claimRoadmap(key, 1), store.claimRoadmap(key, 1)])

    expect(claims.filter(Boolean)).toHaveLength(1)
  })

  it('lets exactly one of two callers take over a stale claim', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, 0)

    const claims = await Promise.all([
      store.claimRoadmap(key, STALE_AFTER_MS + 1),
      store.claimRoadmap(key, STALE_AFTER_MS + 1),
    ])

    expect(claims.filter(Boolean)).toHaveLength(1)
  })

  it('does not take over a design that is still fresh', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, 0)

    expect(await store.claimRoadmap(key, STALE_AFTER_MS - 1)).toBe(false)
  })

  it('never changes a ready row', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, 0)
    await store.saveRoadmap(key, roadmap)

    expect(await store.claimRoadmap(key, STALE_AFTER_MS * 2)).toBe(false)
    await store.saveRoadmap(key, { ...roadmap, goal: 'other' })
    await store.failRoadmap(key)

    expect((await store.getRoadmap(key))?.roadmap?.goal).toBe(roadmap.goal)
  })

  it('gives up waiting after the wait limit', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, 0)
    let clock = 0
    const design = vi.fn()

    await expect(
      ensureRoadmap(
        { store, design, now: () => clock, sleep: async ms => void (clock += ms), waitUpToMs: 9_000 },
        key,
        'Kannada',
      ),
    ).rejects.toThrow('Timed out')
    expect(design).not.toHaveBeenCalled()
  })

  it('rejects an unknown option id without touching the store', async () => {
    const store = createMemorySharedPlanStore()

    await expect(ensureRoadmap({ store, design: vi.fn() }, { ...key, goalId: 'nope' }, 'Kannada')).rejects.toThrow('Unknown')
    expect(store.roadmaps.size).toBe(0)
  })

  it('does not change the shared roadmap when a copy is changed', async () => {
    const store = createMemorySharedPlanStore()
    const first = await ensureRoadmap({ store, design: vi.fn().mockResolvedValue(roadmap) }, key, 'Kannada')

    first.milestones[0].units[0].title = 'changed by one learner'
    first.milestones[0].units[0].detail = detail

    const stored = (await store.getRoadmap(key))?.roadmap
    expect(stored?.milestones[0].units[0].title).toBe('Greetings')
    expect(stored?.milestones[0].units[0].detail).toBeUndefined()
  })
})

describe('ensureUnit', () => {
  const readyRoadmap = async () => {
    const store = createMemorySharedPlanStore()
    await ensureRoadmap({ store, design: vi.fn().mockResolvedValue(roadmap) }, key, 'Kannada')
    return store
  }

  it('designs an unshared unit once and stores it', async () => {
    const store = await readyRoadmap()
    const expand = vi.fn().mockResolvedValue(detail)

    expect(await ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')).toEqual(detail)
    expect((await store.getUnit(key, 'm1u1'))?.status).toBe('ready')
    expect(expand).toHaveBeenCalledWith(
      expect.objectContaining({ brief: {}, learnerContext: null }),
      expect.objectContaining({ milestones: expect.any(Array) }),
      'm1u1',
    )
  })

  it('does not design a unit again when a second learner reaches it', async () => {
    const store = await readyRoadmap()
    const expand = vi.fn().mockResolvedValue(detail)

    await ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')
    await ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')

    expect(expand).toHaveBeenCalledTimes(1)
  })

  it('marks the unit failed when the designer fails, and the next caller takes it over', async () => {
    const store = await readyRoadmap()
    const expand = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(detail)

    await expect(ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')).rejects.toThrow('boom')
    expect((await store.getUnit(key, 'm1u1'))?.status).toBe('failed')
    expect(await ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')).toEqual(detail)
  })

  it('does not store a designed unit with an empty romanized field', async () => {
    const store = await readyRoadmap()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const expand = vi.fn().mockResolvedValue({ ...detail, goalPhrases: [{ ...phrase('a'), romanized: ' ' }, phrase('b'), phrase('c')] })

    await expect(ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')).rejects.toThrow('goalPhrases[0].romanized is empty')
    expect(await store.getUnit(key, 'm1u1')).toMatchObject({ status: 'failed', detail: null })
  })

  it('writes no shared row for a unit id that is not in the shared roadmap', async () => {
    const store = await readyRoadmap()
    const expand = vi.fn().mockResolvedValue(detail)

    await expect(ensureUnit({ store, expand }, key, 'nope', 'Kannada')).rejects.toThrow()
    expect(store.units.size).toBe(0)
    expect(expand).not.toHaveBeenCalled()
  })

  it('writes no shared row for a unit while the shared roadmap is not ready', async () => {
    const store = createMemorySharedPlanStore()
    await store.claimRoadmap(key, Date.now())
    const expand = vi.fn().mockResolvedValue(detail)

    await expect(ensureUnit({ store, expand }, key, 'm1u1', 'Kannada')).rejects.toThrow()
    expect(store.units.size).toBe(0)
    expect((await store.getRoadmap(key))?.status).toBe('designing')
  })
})

describe('designRoadmapRequest', () => {
  const who = { userId: 'u', language: 'kannada', languageName: 'Kannada' }
  const origin = { goalId: 'travel', levelId: 'beginner' }
  const picked = { goal: 'Travel', isDefault: false, level: 'Complete beginner', brief: {}, learnerContext: 'history', origin }
  const setup = () => ({
    design: createMemoryDesignStore(),
    shared: createMemorySharedPlanStore(),
    roadmap: vi.fn().mockResolvedValue(roadmap),
  })

  it('takes the shared path for valid option ids, no brief and a shared store, and stores the origin', async () => {
    const deps = setup()

    const result = await designRoadmapRequest(deps, who, picked)

    expect(result).toEqual({ ...roadmap, origin })
    expect(deps.shared.roadmaps.size).toBe(1)
    expect((await deps.design.getDesign('u', 'kannada'))!.roadmap!.origin).toEqual(origin)
    expect((await deps.design.getDesign('u', 'kannada'))!.request.origin).toEqual(origin)
  })

  it('gives the shared design neither the brief nor the memory context from the request', async () => {
    const deps = setup()

    await designRoadmapRequest(deps, who, picked)

    expect(deps.roadmap).toHaveBeenCalledWith(expect.objectContaining({ brief: {}, learnerContext: null, goal: findGoalOption('travel')!.goalText }))
  })

  it('designs for the learner alone, from the option texts, when a brief field is present', async () => {
    const deps = setup()

    const result = await designRoadmapRequest(deps, who, { ...picked, brief: { notes: 'prefers romanisation' } })

    expect(result?.origin).toBeUndefined()
    expect(deps.shared.roadmaps.size).toBe(0)
    expect(deps.roadmap).toHaveBeenCalledWith(
      expect.objectContaining({
        goal: findGoalOption('travel')!.goalText,
        level: findLevelOption('beginner')!.levelText,
        brief: { notes: 'prefers romanisation' },
        learnerContext: 'history',
      }),
    )
    expect((await deps.design.getDesign('u', 'kannada'))!.request.origin).toEqual(origin)
  })

  it('designs for the learner alone, from the learner text, for an unknown option id', async () => {
    const deps = setup()

    await designRoadmapRequest(deps, who, { ...picked, origin: { goalId: 'skydiving', levelId: 'beginner' } })

    expect(deps.shared.roadmaps.size).toBe(0)
    expect(deps.roadmap).toHaveBeenCalledWith(expect.objectContaining({ goal: 'Travel', level: 'Complete beginner' }))
    expect((await deps.design.getDesign('u', 'kannada'))!.request.origin).toBeUndefined()
  })

  it('designs for the learner alone, from the option texts, when there is no shared store', async () => {
    const deps = { ...setup(), shared: null }

    await designRoadmapRequest(deps, who, picked)

    expect(deps.roadmap).toHaveBeenCalledWith(
      expect.objectContaining({ goal: findGoalOption('travel')!.goalText, learnerContext: 'history' }),
    )
  })

  it('designs a typed goal without touching the shared store', async () => {
    const deps = setup()
    const { origin: _origin, ...typed } = picked

    const result = await designRoadmapRequest(deps, who, { ...typed, goal: 'talk to my in-laws' })

    expect(result?.origin).toBeUndefined()
    expect(deps.shared.roadmaps.size).toBe(0)
    expect(deps.roadmap).toHaveBeenCalledWith(expect.objectContaining({ learnerContext: 'history' }))
  })

  it('Try again on a failed shared request takes the shared path again', async () => {
    const deps = setup()
    deps.roadmap.mockRejectedValueOnce(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const run = (w: typeof who, r: DesignRequest) => designRoadmapRequest(deps, w, r)
    expect(await startRoadmap({ store: deps.design, design: deps.roadmap, run }, who, picked)).toBe('failed')

    expect(await startRoadmap({ store: deps.design, design: deps.roadmap, run }, who, null)).toBe('roadmap')

    expect(deps.shared.roadmaps.size).toBe(1)
    expect((await deps.design.getDesign('u', 'kannada'))!.roadmap!.origin).toEqual(origin)
  })

  it('Try again on a failed request with a brief takes the per-learner path again', async () => {
    const deps = setup()
    deps.roadmap.mockRejectedValueOnce(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const run = (w: typeof who, r: DesignRequest) => designRoadmapRequest(deps, w, r)
    const withBrief = { ...picked, brief: { notes: 'n' } }
    await startRoadmap({ store: deps.design, design: deps.roadmap, run }, who, withBrief)

    await startRoadmap({ store: deps.design, design: deps.roadmap, run }, who, null)

    expect(deps.shared.roadmaps.size).toBe(0)
    expect((await deps.design.getDesign('u', 'kannada'))!.roadmap!.origin).toBeUndefined()
  })
})
