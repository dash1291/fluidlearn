import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FillBlank } from './FillBlank'
import { MultipleChoice } from './MultipleChoice'
import { SentenceArrange } from './SentenceArrange'
import { TranslationChallenge } from './TranslationChallenge'
import { PracticeVerdictsContext } from './practiceVerdicts'
import type { CardVerdict } from './practiceVerdicts'

function render(component: any, props: object, verdicts: Record<string, CardVerdict>) {
  return renderToStaticMarkup(
    createElement(
      PracticeVerdictsContext.Provider,
      { value: { verdicts, publish: () => {} } },
      createElement(component, { submitted: true, onSubmit: () => {}, ...props }),
    ),
  )
}

const mc = { question: 'q', options: ['a', 'b', 'c'], correct_index: 2 }
const mcProps = (selected: number) => ({ input: mc, toolCallId: 'card1', result: { selected_index: selected } })
const fb = { sentence_template: 'I ___ it', correct_answer: 'saw' }
const fbProps = { input: fb, toolCallId: 'card1', result: { answer: 'seen' } }

describe('multiple choice verdict by card id', () => {
  it('marks a wrong pick red and the card correct_index green', () => {
    const html = render(MultipleChoice, mcProps(0), { card1: { correct: false, correctForm: 'c' } })
    expect(html.match(/option-wrong/g)).toHaveLength(1)
    expect(html.match(/option-correct/g)).toHaveLength(1)
    expect(html.indexOf('option-wrong')).toBeLessThan(html.indexOf('option-correct'))
  })

  it('marks a right pick green only', () => {
    const html = render(MultipleChoice, mcProps(2), { card1: { correct: true, correctForm: 'c' } })
    expect(html.match(/option-correct/g)).toHaveLength(1)
    expect(html).not.toContain('option-wrong')
  })

  it('stays neutral before the verdict', () => {
    const html = render(MultipleChoice, mcProps(0), {})
    expect(html).not.toContain('option-correct')
    expect(html).not.toContain('option-wrong')
    expect(html).toContain('option-selected')
  })

  it('ignores a verdict for another card id', () => {
    const html = render(MultipleChoice, mcProps(0), { other: { correct: false, correctForm: 'c' } })
    expect(html).not.toContain('option-correct')
    expect(html).not.toContain('option-wrong')
  })
})

describe('fill blank verdict by card id', () => {
  it('marks a miss red and shows the tutor correct form', () => {
    const html = render(FillBlank, fbProps, { card1: { correct: false, correctForm: 'saw it' } })
    expect(html).toContain('blank-wrong')
    expect(html).toContain('Answer: saw it')
  })

  it('marks a right answer green with no Answer line', () => {
    const html = render(FillBlank, fbProps, { card1: { correct: true, correctForm: 'seen' } })
    expect(html).toContain('blank-correct')
    expect(html).not.toContain('Answer:')
  })

  it('renders no hint even when an old saved card carries one', () => {
    const props = { input: { ...fb, hint: 'past tense of see' }, toolCallId: 'card1', submitted: false }
    const html = render(FillBlank, props, {})
    expect(html).not.toContain('past tense of see')
    expect(html).not.toContain('Hint')
  })

  it('stays neutral before the verdict and for another card id', () => {
    for (const verdicts of [{} as Record<string, CardVerdict>, { other: { correct: false, correctForm: 'x' } }]) {
      const html = render(FillBlank, fbProps, verdicts)
      expect(html).toContain('blank-submitted')
      expect(html).not.toContain('Answer:')
    }
  })
})

describe('translation and arrange verdicts', () => {
  it('colours the translation entry and shows the correct form on a miss', () => {
    const props = { input: { prompt: 'p', direction: 'to_target', correct_answer: 'x' }, toolCallId: 'card1', result: { answer: 'y' } }
    const html = render(TranslationChallenge, props, { card1: { correct: false, correctForm: 'x' } })
    expect(html).toContain('result-wrong')
    expect(html).toContain('Answer: x')
  })

  it('colours arranged chips and shows the correct form on a miss', () => {
    const props = { input: { words: ['a', 'b'], correct_order: ['a', 'b'] }, toolCallId: 'card1', result: { order: ['b', 'a'] } }
    const html = render(SentenceArrange, props, { card1: { correct: false, correctForm: 'a b' } })
    expect(html).toContain('word-chip-wrong')
    expect(html).toContain('Answer: a b')
  })
})

describe('multiple choice options stored as a JSON string', () => {
  it('renders the four options', () => {
    const input = { question: 'q', options: '["ashte", "kooda", "matthu", "jotege"]', correct_index: 1 }
    const html = render(MultipleChoice, { input, toolCallId: 'card1', result: { selected_index: 0 } }, {})
    expect(html.match(/option-letter/g)).toHaveLength(4)
    expect(html).toContain('jotege')
  })

  it('shows the correct option from the parsed options as the answer', () => {
    const input = { question: 'q', options: '["ashte", "kooda", "matthu", "jotege"]', correct_index: 1 }
    const html = render(MultipleChoice, { input, toolCallId: 'card1', result: { selected_index: 0 } }, { card1: { correct: false, correctForm: '' } })
    expect(html).toContain('Answer: kooda')
  })

  it('renders an error state for unreadable options', () => {
    const input = { question: 'q', options: 'ashte, kooda', correct_index: 1 }
    const html = render(MultipleChoice, { input, toolCallId: 'card1' }, {})
    expect(html).toContain('This card could not be shown')
    expect(html).not.toContain('option-letter')
  })
})
