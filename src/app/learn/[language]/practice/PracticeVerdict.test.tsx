import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PracticeVerdict } from './PracticeVerdict'

const render = (input: object, result?: unknown) =>
  renderToStaticMarkup(createElement(PracticeVerdict, { input, submitted: false, result, onSubmit: () => {} }))

describe('PracticeVerdict', () => {
  it('renders nothing visible for a recorded verdict', () => {
    expect(render({ correct: false, correctForm: 'B', recorded: true, cardToolCallId: 'c1', answered: 1, size: 2 })).toBe('')
  })

  it('renders nothing for a refused call or before the result exists', () => {
    expect(render({ correct: true }, { recorded: false, reason: 'unknown_item' })).toBe('')
    expect(render({ correct: true })).toBe('')
  })

  it('renders nothing after reload from saved call args and details', () => {
    expect(render({ correct: false, correctForm: 'B' }, { recorded: true, cardToolCallId: 'c1', answered: 1, size: 2 })).toBe('')
  })
})
