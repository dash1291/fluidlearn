import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemorySharedPlanStore, sharedProfile } from '../../src/lang-app/plan/sharedPlans'
import { validateRoadmap } from '../../src/lang-app/plan/validatePlan'
import { listPlanDirs } from './common'
import { describeDryRun, loadPlan } from './loadPlans'

const key = { language: 'french', goalId: 'travel', levelId: 'beginner' }
const profile = sharedProfile(key)!

const unit = (id: string) => ({ id, title: id, objectives: ['o'], masteryCriteria: ['m'] })
const rawRoadmap = {
  pronunciationRules: [],
  cultureNotes: [],
  milestones: [
    { id: 'm1', title: 'A', description: 'a', units: [unit('m1u1'), unit('m1u2')] },
    { id: 'm2', title: 'B', description: 'b', units: [unit('m2u1')] },
  ],
}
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
const accepted = () => {
  const r = validateRoadmap(rawRoadmap, profile, 'claude-code')
  if (!r.ok) throw new Error(r.errors.join('; '))
  return r.value
}

const roots: string[] = []
function dataDir(files: Record<string, unknown>) {
  const root = mkdtempSync(join(tmpdir(), 'shared-plans-'))
  roots.push(root)
  const dir = join(root, 'french', 'travel__beginner')
  mkdirSync(dir, { recursive: true })
  for (const [name, value] of Object.entries(files)) writeFileSync(join(dir, name), JSON.stringify(value))
  return { root, entry: { dir, ...key } }
}
afterEach(() => roots.splice(0).forEach(r => rmSync(r, { recursive: true, force: true })))

describe('loadPlan', () => {
  it('loads a roadmap and its unit into an empty store', async () => {
    const store = createMemorySharedPlanStore()
    const { entry } = dataDir({ 'roadmap.json': accepted(), 'unit.json': { unitId: 'm1u1', detail } })

    const result = await loadPlan(store, entry)

    expect(result).toEqual({ roadmap: { status: 'loaded' }, unit: { unitId: 'm1u1', status: 'loaded' } })
    const row = await store.getRoadmap(key)
    expect(row?.status).toBe('ready')
    expect(row?.roadmap?.designedBy).toBe('claude-code')
    expect((await store.getUnit(key, 'm1u1'))?.status).toBe('ready')
  })

  it('leaves a ready roadmap and unit unchanged', async () => {
    const store = createMemorySharedPlanStore()
    const first = dataDir({ 'roadmap.json': accepted(), 'unit.json': { unitId: 'm1u1', detail } })
    await loadPlan(store, first.entry)
    const before = structuredClone([...store.roadmaps.values(), ...store.units.values()])

    const second = dataDir({ 'roadmap.json': accepted(), 'unit.json': { unitId: 'm1u1', detail: { ...detail, pitfalls: ['changed'] } } })
    const result = await loadPlan(store, second.entry)

    expect(result).toEqual({ roadmap: { status: 'already ready' }, unit: { unitId: 'm1u1', status: 'already ready' } })
    expect([...store.roadmaps.values(), ...store.units.values()]).toEqual(before)
  })

  it('does not load a unit against a stored roadmap that differs from the file', async () => {
    const store = createMemorySharedPlanStore()
    await loadPlan(store, dataDir({ 'roadmap.json': { ...accepted(), designedBy: 'someone-else' } }).entry)
    const before = structuredClone(await store.getRoadmap(key))
    const { entry } = dataDir({ 'roadmap.json': accepted(), 'unit.json': { unitId: 'm1u1', detail } })

    const result = await loadPlan(store, entry)

    const after = await store.getRoadmap(key)
    expect(after?.status).toBe('ready')
    expect(after?.roadmap?.designedBy).toBe('someone-else')
    expect(after).toEqual(before)

    expect(result.roadmap).toEqual({ status: 'already ready' })
    expect(result.unit).toMatchObject({ unitId: 'm1u1', status: 'failed', reason: expect.stringContaining('not the one in roadmap.json') })
    expect(store.units.size).toBe(0)
  })

  it('loads the unit on a rerun when the stored roadmap equals the file', async () => {
    const store = createMemorySharedPlanStore()
    await loadPlan(store, dataDir({ 'roadmap.json': accepted() }).entry)
    const { entry } = dataDir({ 'roadmap.json': accepted(), 'unit.json': { unitId: 'm1u1', detail } })

    const result = await loadPlan(store, entry)

    expect(result).toEqual({ roadmap: { status: 'already ready' }, unit: { unitId: 'm1u1', status: 'loaded' } })
    expect((await store.getUnit(key, 'm1u1'))?.status).toBe('ready')
  })

  it('refuses an invalid file and claims nothing', async () => {
    const store = createMemorySharedPlanStore()
    const broken = { ...accepted(), milestones: accepted().milestones.slice(0, 1) }
    const { entry } = dataDir({ 'roadmap.json': broken })

    const result = await loadPlan(store, entry)

    expect(result.roadmap?.status).toBe('failed')
    expect(store.roadmaps.size).toBe(0)
    expect(store.units.size).toBe(0)
  })

  it('refuses a roadmap whose goal no longer matches the option', async () => {
    const store = createMemorySharedPlanStore()
    const { entry } = dataDir({ 'roadmap.json': { ...accepted(), goal: 'an old wording' } })

    const result = await loadPlan(store, entry)

    expect(result.roadmap).toMatchObject({ status: 'failed' })
    expect(store.roadmaps.size).toBe(0)
  })
})

describe('listPlanDirs and the dry run', () => {
  it('lists nothing for a missing data directory', () => {
    expect(listPlanDirs(join(tmpdir(), 'shared-plans-does-not-exist'))).toEqual([])
  })

  it('lists a directory with accepted files and describes it without a store', () => {
    const { root } = dataDir({ 'roadmap.json': accepted() })
    const [entry] = listPlanDirs(root, 'french')
    expect(entry).toMatchObject(key)
    expect(describeDryRun(entry)).toBe('french travel/beginner: would load roadmap unless a ready one exists')
    expect(listPlanDirs(root, 'german')).toEqual([])
  })
})
