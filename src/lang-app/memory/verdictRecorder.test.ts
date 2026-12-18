import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageMemoryStore } from './store'
import { createVerdictRecorder } from './verdictRecorder'

const fill = { sentence_template: 'I ___ it', correct_answer: 'saw', answer_meaning: 'saw' }

describe('memory scoring from the tutor verdict', () => {
  let saved: Map<string, string>
  beforeEach(() => {
    saved = new Map()
    vi.stubGlobal('window', {
      localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) },
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  const setup = () => {
    const store = new LanguageMemoryStore('kannada')
    return { store, recorder: createVerdictRecorder(store) }
  }
  const word = (store: LanguageMemoryStore) => store.getData()?.words.saw

  it('records a right verdict as right', () => {
    const { store, recorder } = setup()
    recorder.answered('show_fill_blank', fill, { answer: 'saw', toolCallId: 'c1' })
    expect(word(store)).toBeUndefined()
    recorder.verdict({ correct: true, cardToolCallId: 'c1' })
    expect(word(store)).toMatchObject({ correctCount: 1, incorrectCount: 0 })
  })

  it('records a wrong verdict as wrong', () => {
    const { store, recorder } = setup()
    recorder.answered('show_fill_blank', fill, { answer: 'seen', toolCallId: 'c1' })
    recorder.verdict({ correct: false, cardToolCallId: 'c1' })
    expect(word(store)).toMatchObject({ correctCount: 0, incorrectCount: 1 })
  })

  it('records once per card', () => {
    const { store, recorder } = setup()
    recorder.answered('show_fill_blank', fill, { answer: 'saw', toolCallId: 'c1' })
    recorder.verdict({ correct: true, cardToolCallId: 'c1' })
    recorder.verdict({ correct: true, cardToolCallId: 'c1' })
    expect(word(store)).toMatchObject({ correctCount: 1, incorrectCount: 0 })
  })

  it('records nothing for a verdict with no answered card', () => {
    const { store, recorder } = setup()
    recorder.verdict({ correct: true, cardToolCallId: 'c1' })
    expect(word(store)).toBeUndefined()
  })

  it('does not shift later verdicts when one card gets no verdict', () => {
    const { store, recorder } = setup()
    recorder.answered('show_fill_blank', { ...fill, correct_answer: 'ate', answer_meaning: 'ate' }, { answer: 'ate', toolCallId: 'a' })
    recorder.answered('show_fill_blank', fill, { answer: 'saw', toolCallId: 'b' })
    recorder.verdict({ correct: true, cardToolCallId: 'b' })
    expect(store.getData()?.words.ate).toBeUndefined()
    expect(word(store)).toMatchObject({ correctCount: 1, incorrectCount: 0 })
  })

  it('ignores a verdict for an unknown card id', () => {
    const { store, recorder } = setup()
    recorder.answered('show_fill_blank', fill, { answer: 'saw', toolCallId: 'a' })
    recorder.verdict({ correct: true, cardToolCallId: 'zzz' })
    expect(word(store)).toBeUndefined()
  })

  it('scores a flashcard by its rating without a verdict', () => {
    const { store, recorder } = setup()
    recorder.answered('show_flashcard', { front: 'saw', back: 'x' }, { rating: 'good' })
    expect(word(store)).toMatchObject({ correctCount: 1, incorrectCount: 0 })
  })
})
