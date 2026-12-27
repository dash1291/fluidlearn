import { describe, expect, it } from 'vitest'
import { applyDesign } from './applyDesign'
import { completeUnit, emptyMemoryData, setPlan, setUnitDetail } from '@/lang-app/memory/progress'
import { detail, roadmap } from './fixtures'

const withPlan = () => setPlan(emptyMemoryData(), roadmap)

describe('applyDesign', () => {
  it('sets the plan when the data has none', () => {
    expect(applyDesign(emptyMemoryData(), { roadmap, units: {} })?.learningPlan?.goal).toBe('order food')
  })

  it('does not overwrite the progress of an existing plan', () => {
    const progressed = completeUnit(withPlan(), 'm1u1')
    expect(applyDesign(progressed, { roadmap, units: {} })).toBeNull()
  })

  it('sets detail on a unit that lacks it', () => {
    const next = applyDesign(withPlan(), { roadmap, units: { m1u1: { detail } } })
    expect(next?.learningPlan?.milestones[0].units?.[0].detail).toEqual(detail)
  })

  it('keeps detail a unit already has', () => {
    const data = setUnitDetail(withPlan(), 'm1u1', detail)
    expect(applyDesign(data, { roadmap, units: { m1u1: { detail: { ...detail, pitfalls: ['changed'] } } } })).toBeNull()
  })

  it('merges detail alone when no roadmap is stored', () => {
    const next = applyDesign(withPlan(), { roadmap: null, units: { m1u2: { detail } } })
    expect(next?.learningPlan?.milestones[0].units?.[1].detail).toEqual(detail)
  })

  it('ignores a design for another goal', () => {
    expect(applyDesign(withPlan(), { roadmap: { ...roadmap, goal: 'other' }, units: { m1u1: { detail } } })).toBeNull()
  })

  it('does nothing without a plan or a roadmap', () => {
    expect(applyDesign(emptyMemoryData(), { roadmap: null, units: { m1u1: { detail } } })).toBeNull()
  })

  it('does not change its input', () => {
    const data = withPlan()
    applyDesign(data, { roadmap, units: { m1u1: { detail } } })
    expect(data.learningPlan?.milestones[0].units?.[0].detail).toBeUndefined()
  })
})
