import { describe, expect, it } from 'vitest'
import {
  SESSION_GAP_MS,
  answeredCard,
  applyAnswer,
  applyPlanProgress,
  completeMilestone,
  completeUnit,
  emptyMemoryData,
  recordExerciseResult,
  recordVocabulary,
  setPlan,
  setUnitDetail,
  setWordMeanings,
  touchSession,
  updatePreferences,
} from './progress'
import { detail, roadmap } from '../plan/fixtures'
import type { LanguageMemoryData } from './types'

const MIN = 60_000
const withPlan = (): LanguageMemoryData => setPlan(emptyMemoryData(), roadmap, 1000)

describe('touchSession', () => {
  it('counts the first turn and sets the date', () => {
    const next = touchSession(emptyMemoryData(), 5000)
    expect(next.sessionCount).toBe(1)
    expect(next.lastSessionDate).toBe(5000)
  })

  it('does not count a turn 29 minutes after the last, but moves the date', () => {
    const base = { ...emptyMemoryData(), sessionCount: 3, lastSessionDate: 1000 }
    const next = touchSession(base, 1000 + 29 * MIN)
    expect(next.sessionCount).toBe(3)
    expect(next.lastSessionDate).toBe(1000 + 29 * MIN)
  })

  it('counts a turn 31 minutes after the last', () => {
    const base = { ...emptyMemoryData(), sessionCount: 3, lastSessionDate: 1000 }
    expect(touchSession(base, 1000 + 31 * MIN).sessionCount).toBe(4)
    expect(SESSION_GAP_MS).toBe(30 * MIN)
  })

  it('does not change its input', () => {
    const base = emptyMemoryData()
    touchSession(base, 5000)
    expect(base.sessionCount).toBe(0)
  })
})

describe('recordExerciseResult', () => {
  it('adds a flashcard word with its meaning; good and easy are correct', () => {
    const next = recordExerciseResult(emptyMemoryData(), 'show_flashcard', { front: 'neeru', back: 'water' }, { rating: 'good' }, 7)
    expect(next.words.neeru).toEqual({ correctCount: 1, incorrectCount: 0, lastSeen: 7, meaning: 'water', meaningSource: 'exercise' })
    expect(next.totalExercises).toBe(1)
    expect(next.totalCorrect).toBe(1)
  })

  it('counts a hard or again flashcard as wrong', () => {
    const next = recordExerciseResult(emptyMemoryData(), 'show_flashcard', { front: 'neeru', back: 'water' }, { rating: 'again' }, 7)
    expect(next.words.neeru.incorrectCount).toBe(1)
    expect(next.totalCorrect).toBe(0)
  })

  it('adds a fill-blank answer and uses is_correct', () => {
    const next = recordExerciseResult(
      emptyMemoryData(),
      'show_fill_blank',
      { correct_answer: 'mane', answer_meaning: 'house' },
      { is_correct: true },
      7,
    )
    expect(next.words.mane).toMatchObject({ correctCount: 1, meaning: 'house' })
  })

  it('adds a to_target translation of two words or fewer, not a longer one or a to_english one', () => {
    const add = (input: Record<string, unknown>) =>
      Object.keys(recordExerciseResult(emptyMemoryData(), 'show_translation', input, { is_correct: true }).words)
    expect(add({ correct_answer: 'nandri swami', direction: 'to_target', prompt: 'thanks' })).toEqual(['nandri swami'])
    expect(add({ correct_answer: 'a b c', direction: 'to_target', prompt: 'x' })).toEqual([])
    expect(add({ correct_answer: 'water', direction: 'to_english', prompt: 'x' })).toEqual([])
  })

  it('counts the exercise but adds no word for other tools', () => {
    const next = recordExerciseResult(emptyMemoryData(), 'show_multiple_choice', { question: 'q' }, { is_correct: false })
    expect(next.totalExercises).toBe(1)
    expect(next.words).toEqual({})
  })

  it('keeps an exercise meaning over a missing one and accumulates counts', () => {
    const first = recordExerciseResult(emptyMemoryData(), 'show_fill_blank', { correct_answer: 'mane', answer_meaning: 'house' }, { is_correct: true }, 1)
    const second = recordExerciseResult(first, 'show_fill_blank', { correct_answer: 'mane' }, { is_correct: false }, 2)
    expect(second.words.mane).toEqual({ correctCount: 1, incorrectCount: 1, lastSeen: 2, meaning: 'house', meaningSource: 'exercise' })
  })

  it('infers the level from the totals', () => {
    const base = { ...emptyMemoryData(), sessionCount: 5 }
    expect(recordExerciseResult(base, 'show_arrange', {}, { is_correct: true }).inferredLevel).toBe('intermediate')
  })
})

describe('setWordMeanings', () => {
  const base = (): LanguageMemoryData => ({
    ...emptyMemoryData(),
    words: {
      a: { correctCount: 1, incorrectCount: 0, lastSeen: 1 },
      b: { correctCount: 1, incorrectCount: 0, lastSeen: 1, meaning: 'kept', meaningSource: 'exercise' },
    },
  })

  it('sets a lookup meaning on a practised word', () => {
    expect(setWordMeanings(base(), { a: ' water ' }).words.a).toMatchObject({ meaning: 'water', meaningSource: 'lookup' })
  })

  it('never replaces an exercise meaning, ignores unknown words and blanks', () => {
    const next = setWordMeanings(base(), { b: 'other', zzz: 'x', a: '  ' })
    expect(next.words.b.meaning).toBe('kept')
    expect(next.words.zzz).toBeUndefined()
    expect(next.words.a.meaning).toBeUndefined()
  })
})

describe('recordVocabulary', () => {
  it('adds new words by normalised key and keeps the first entry', () => {
    const first = recordVocabulary(emptyMemoryData(), [{ word: 'Vanakkam', translation: 'hello', pronunciation: 'va' }], 9)
    const next = recordVocabulary(first, [{ word: ' vanakkam ', translation: 'again' }, { word: 'nandri', translation: 'thanks' }], 10)
    expect(Object.values(next.vocabulary!).map(v => [v.word, v.translation, v.firstSeen])).toEqual([
      ['Vanakkam', 'hello', 9],
      ['nandri', 'thanks', 10],
    ])
  })
})

describe('updatePreferences', () => {
  it('sets the preferences', () => {
    expect(updatePreferences(emptyMemoryData(), '- romanised').userPreferences).toBe('- romanised')
  })
})

describe('plan progress', () => {
  it('setPlan activates the first unit of the first milestone', () => {
    const plan = withPlan().learningPlan!
    expect(plan.currentMilestoneId).toBe('m1')
    expect(plan.currentUnitId).toBe('m1u1')
    expect(plan.milestones[0].units?.map(u => u.status)).toEqual(['in_progress', 'pending'])
    expect(plan.createdAt).toBe(1000)
  })

  it('completeUnit moves to the next unit in the milestone', () => {
    const plan = completeUnit(withPlan(), 'm1u1', 2000).learningPlan!
    expect(plan.milestones[0].units?.map(u => u.status)).toEqual(['completed', 'in_progress'])
    expect(plan.currentUnitId).toBe('m1u2')
    expect(plan.updatedAt).toBe(2000)
  })

  it('completeUnit on the last unit of a milestone finishes it', () => {
    const plan = completeUnit(completeUnit(withPlan(), 'm1u1'), 'm1u2').learningPlan!
    expect(plan.milestones[0].status).toBe('completed')
    expect(plan.currentMilestoneId).toBeNull()
    expect(plan.currentUnitId).toBeNull()
  })

  it('completeUnit ignores an unknown unit and a missing plan', () => {
    expect(completeUnit(withPlan(), 'nope')).toEqual(withPlan())
    expect(completeUnit(emptyMemoryData(), 'm1u1')).toEqual(emptyMemoryData())
  })

  it('completeMilestone completes its units', () => {
    const plan = completeMilestone(withPlan(), 'm1').learningPlan!
    expect(plan.milestones[0].units?.every(u => u.status === 'completed')).toBe(true)
  })

  it('setUnitDetail sets the detail on a known unit only', () => {
    expect(setUnitDetail(withPlan(), 'm1u2', detail).learningPlan!.milestones[0].units?.[1].detail).toEqual(detail)
    expect(setUnitDetail(withPlan(), 'nope', detail)).toEqual(withPlan())
  })
})

describe('answeredCard and applyAnswer', () => {
  const history = [
    { role: 'user', content: 'x' },
    { role: 'assistant', content: [{ type: 'toolCall', id: 'c1', name: 'show_flashcard', arguments: { front: 'neeru', back: 'water' } }] },
  ]
  const result = (details: unknown) => ({ role: 'toolResult', toolCallId: 'c1', toolName: 'show_flashcard', details })

  it('finds the call by id and carries the result details', () => {
    expect(answeredCard(history, result({ rating: 'easy' }))).toEqual({
      toolCallId: 'c1',
      toolName: 'show_flashcard',
      input: { front: 'neeru', back: 'water' },
      details: { rating: 'easy' },
    })
  })

  it('is null for an unknown id or a result that is not a tool result', () => {
    expect(answeredCard(history, { role: 'toolResult', toolCallId: 'zz' })).toBeNull()
    expect(answeredCard(history, { role: 'user' })).toBeNull()
    expect(answeredCard(history, undefined)).toBeNull()
  })

  it('records a self-graded card', () => {
    const next = applyAnswer(emptyMemoryData(), answeredCard(history, result({ rating: 'good' }))!)!
    expect(next.words.neeru.correctCount).toBe(1)
  })

  it('writes nothing for a skipped card, ask_choice, a plan card or a tutor-graded card', () => {
    const card = (toolName: string, details: Record<string, unknown>) => ({ toolCallId: 'c', toolName, input: {}, details })
    expect(applyAnswer(emptyMemoryData(), card('show_flashcard', { skipped: true }))).toBeNull()
    expect(applyAnswer(emptyMemoryData(), card('ask_choice', { selected: 'a' }))).toBeNull()
    expect(applyAnswer(emptyMemoryData(), card('set_learning_plan', { accepted: true }))).toBeNull()
    expect(applyAnswer(emptyMemoryData(), card('update_learning_plan', { accepted: true }))).toBeNull()
    expect(applyAnswer(emptyMemoryData(), card('show_fill_blank', { answer: 'x' }))).toBeNull()
  })
})

describe('applyPlanProgress', () => {
  it('completes the named unit and gives the next unit its designed detail', () => {
    const next = applyPlanProgress(withPlan(), { completedUnitId: 'm1u1' }, id => (id === 'm1u2' ? detail : null))!
    const units = next.learningPlan!.milestones[0].units!
    expect(units[0].status).toBe('completed')
    expect(units[1].detail).toEqual(detail)
  })

  it('leaves the next unit without detail when none is designed', () => {
    const next = applyPlanProgress(withPlan(), { completedUnitId: 'm1u1' }, () => null)!
    expect(next.learningPlan!.milestones[0].units![1].detail).toBeUndefined()
  })

  it('completes a named milestone', () => {
    expect(applyPlanProgress(withPlan(), { completedMilestoneId: 'm1' }, () => null)!.learningPlan!.milestones[0].status).toBe('completed')
  })

  it('completes the current unit when the call names none', () => {
    expect(applyPlanProgress(withPlan(), {}, () => null)!.learningPlan!.currentUnitId).toBe('m1u2')
  })

  it('writes nothing without a plan', () => {
    expect(applyPlanProgress(emptyMemoryData(), {}, () => null)).toBeNull()
  })
})
