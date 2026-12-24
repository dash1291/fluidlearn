// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { LanguageMemoryStore } from '@/lang-app/memory/store'
import { applyDesign } from './applyDesign'
import { detail, roadmap } from './fixtures'

let store: LanguageMemoryStore

beforeEach(() => {
  localStorage.clear()
  store = new LanguageMemoryStore('kannada')
})

describe('applyDesign', () => {
  it('sets the plan when the store has none', () => {
    expect(applyDesign(store, { roadmap, units: {} })).toBe(true)
    expect(store.getPlan()?.goal).toBe('order food')
  })

  it('does not overwrite the progress of an existing plan', () => {
    store.setPlan(roadmap)
    store.completeUnit('m1u1')

    expect(applyDesign(store, { roadmap, units: {} })).toBe(false)
    expect(store.getPlan()?.milestones[0].units?.[0].status).toBe('completed')
    expect(store.getPlan()?.currentUnitId).toBe('m1u2')
  })

  it('sets detail on a unit that lacks it', () => {
    store.setPlan(roadmap)

    expect(applyDesign(store, { roadmap, units: { m1u1: { detail } } })).toBe(true)
    expect(store.getPlan()?.milestones[0].units?.[0].detail).toEqual(detail)
  })

  it('keeps detail a unit already has', () => {
    store.setPlan(roadmap)
    store.setUnitDetail('m1u1', detail)
    const other = { ...detail, pitfalls: ['changed'] }

    expect(applyDesign(store, { roadmap, units: { m1u1: { detail: other } } })).toBe(false)
    expect(store.getPlan()?.milestones[0].units?.[0].detail).toEqual(detail)
  })

  it('merges detail alone when the server holds no roadmap', () => {
    store.setPlan(roadmap)

    expect(applyDesign(store, { roadmap: null, units: { m1u2: { detail } } })).toBe(true)
    expect(store.getPlan()?.milestones[0].units?.[1].detail).toEqual(detail)
  })

  it('ignores detail for a roadmap with a different goal', () => {
    store.setPlan({ ...roadmap, goal: 'something else' })

    expect(applyDesign(store, { roadmap, units: { m1u1: { detail } } })).toBe(false)
  })

  it('reports no change when there is nothing to apply', () => {
    expect(applyDesign(store, { roadmap: null, units: {} })).toBe(false)
  })
})
