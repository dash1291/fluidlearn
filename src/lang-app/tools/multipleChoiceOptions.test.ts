import { describe, expect, it } from 'vitest'
import { readMultipleChoiceOptions } from './multipleChoiceOptions'

describe('readMultipleChoiceOptions', () => {
  it('returns an array of strings as is', () => {
    expect(readMultipleChoiceOptions(['a', 'b'])).toEqual(['a', 'b'])
  })

  it('parses the stored JSON string', () => {
    expect(readMultipleChoiceOptions('["ashte", "kooda", "matthu", "jotege"]')).toEqual(['ashte', 'kooda', 'matthu', 'jotege'])
  })

  it('returns null for a string that is not JSON', () => {
    expect(readMultipleChoiceOptions('ashte, kooda')).toBeNull()
  })

  it('returns null for a JSON string that is not an array', () => {
    expect(readMultipleChoiceOptions('{"a": 1}')).toBeNull()
    expect(readMultipleChoiceOptions('"ashte"')).toBeNull()
  })

  it('returns null for an array with a non-string item', () => {
    expect(readMultipleChoiceOptions(['a', 2])).toBeNull()
    expect(readMultipleChoiceOptions('["a", 2]')).toBeNull()
  })
})
