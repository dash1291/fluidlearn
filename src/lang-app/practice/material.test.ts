import { describe, expect, it } from 'vitest'
import type { LanguageMemoryData } from '../memory/types'
import { practiceMaterial } from './material'

const memory: LanguageMemoryData = {
  sessionCount: 0,
  lastSessionDate: null,
  totalExercises: 0,
  totalCorrect: 0,
  inferredLevel: 'beginner',
  words: { hodidde: { correctCount: 1, incorrectCount: 0, lastSeen: 1, meaning: 'went (past, I)' } },
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: null,
  vocabulary: { neeru: { word: 'neeru', translation: 'water', firstSeen: 1 } },
}

describe('practiceMaterial', () => {
  it('lists stored words as they are', () => {
    const text = practiceMaterial({ memory })

    expect(text).toContain('- neeru = water')
    expect(text).toContain('- hodidde = went (past, I)')
  })

  it('lists every taught item once, oldest first, as text (romanized) = meaning', () => {
    const text = practiceMaterial({
      memory: null,
      compactions: [
        {
          createdAt: Date.UTC(2026, 11, 5),
          extract: { items: [{ kind: 'word', text: 'neeru', meaning: 'water (again)' }, { kind: 'word', text: 'mane', meaning: 'house' }] },
        },
        {
          createdAt: Date.UTC(2026, 10, 1),
          extract: { items: [{ kind: 'verb_form', text: 'hodidde', romanized: 'hOdidde', meaning: 'went (past, I)', note: 'corrected from hodenu' }, { kind: 'word', text: 'Neeru', meaning: 'water' }] },
        },
        { createdAt: Date.UTC(2026, 11, 6), extract: null },
      ],
    })

    expect(text).toContain('## Everything taught in Learn\n\n- hodidde (hOdidde) = went (past, I)\n- Neeru = water\n- mane = house')
    expect(text).not.toContain('corrected from hodenu')
    expect(text).not.toContain('water (again)')
  })

  it('says nothing is saved when there are no compactions', () => {
    expect(practiceMaterial({ memory: null })).toContain('## Everything taught in Learn\n\nNothing saved yet.')
  })

  it('has no Learn conversation and no past results sections', () => {
    const text = practiceMaterial({ memory })

    expect(text).not.toContain('Learn conversation')
    expect(text).not.toContain('Past practice results')
  })
})
