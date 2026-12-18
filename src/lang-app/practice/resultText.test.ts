import { describe, expect, it } from 'vitest'
import { formatPracticeResult } from './resultText'

describe('formatPracticeResult', () => {
  it('states what the learner answered, with no verdict', () => {
    const texts = [
      formatPracticeResult('show_fill_blank', { answer: 'a' }),
      formatPracticeResult('show_translation', { answer: 'a' }),
      formatPracticeResult('show_multiple_choice', { selected_index: 1, selected: 'b' }),
      formatPracticeResult('show_arrange', { order: ['x', 'y'] }),
    ]
    expect(texts).toEqual(['User submitted: "a".', 'User submitted: "a".', 'User selected "b".', 'User arranged: [x, y].'])
    for (const t of texts) expect(t).not.toMatch(/checked|correct|wrong/i)
  })

  it('leaves other results to the ui text', () => {
    expect(formatPracticeResult('show_fill_blank', { skipped: true })).toBeUndefined()
    expect(formatPracticeResult('show_flashcard', { rating: 'good' })).toBeUndefined()
  })
})
