import { describe, expect, it } from 'vitest'
import { parseDesignRequest } from './designRequest'

const valid = { goal: 'order food', isDefault: false, level: 'beginner' }

describe('parseDesignRequest', () => {
  it('accepts a request with no brief and no context', () => {
    expect(parseDesignRequest(valid)).toEqual({ ...valid, brief: {}, learnerContext: null })
  })

  it('keeps the brief fields and drops unknown keys', () => {
    const parsed = parseDesignRequest({ ...valid, brief: { notes: 'n', exclusions: ['x'], extra: 1 }, learnerContext: 'ctx', other: 2 })

    expect(parsed).toEqual({ ...valid, brief: { notes: 'n', exclusions: ['x'] }, learnerContext: 'ctx' })
  })

  it('records both option ids as the origin and ignores a single id', () => {
    expect(parseDesignRequest({ ...valid, goalOptionId: 'travel', levelOptionId: 'beginner' })?.origin).toEqual({ goalId: 'travel', levelId: 'beginner' })
    expect(parseDesignRequest({ ...valid, goalOptionId: 'travel' })?.origin).toBeUndefined()
  })

  it('rejects a request without a goal, a boolean isDefault or a level', () => {
    expect(parseDesignRequest({ ...valid, goal: '' })).toBeNull()
    expect(parseDesignRequest({ ...valid, isDefault: 'no' })).toBeNull()
    expect(parseDesignRequest({ ...valid, level: undefined })).toBeNull()
  })

  it('rejects a brief field of the wrong type', () => {
    expect(parseDesignRequest({ ...valid, brief: { prioritySituations: 'cafes' } })).toBeNull()
    expect(parseDesignRequest({ ...valid, brief: { notes: 3 } })).toBeNull()
  })

  it('rejects a non-object', () => {
    expect(parseDesignRequest(null)).toBeNull()
    expect(parseDesignRequest('goal')).toBeNull()
  })
})
