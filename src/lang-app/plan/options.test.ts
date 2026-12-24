import { describe, expect, it } from 'vitest'
import { GOAL_OPTIONS, LEVEL_OPTIONS } from './options'

describe('plan options', () => {
  it('has unique ids in each list', () => {
    expect(new Set(GOAL_OPTIONS.map(o => o.id)).size).toBe(GOAL_OPTIONS.length)
    expect(new Set(LEVEL_OPTIONS.map(o => o.id)).size).toBe(LEVEL_OPTIONS.length)
  })

  it('holds 2 to 4 entries in each list, the range ask_choice accepts', () => {
    for (const list of [GOAL_OPTIONS, LEVEL_OPTIONS]) {
      expect(list.length).toBeGreaterThanOrEqual(2)
      expect(list.length).toBeLessThanOrEqual(4)
    }
  })

  it('has exactly one default goal', () => {
    expect(GOAL_OPTIONS.filter(o => o.isDefault)).toHaveLength(1)
  })
})
