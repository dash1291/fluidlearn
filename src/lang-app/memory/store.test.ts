import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageMemoryStore } from './store'
import type { LanguageMemoryData } from './types'

describe('getVocabulary', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('merges plan phrases, vocabulary cards and scored words', () => {
    const data: LanguageMemoryData = {
      sessionCount: 0,
      lastSessionDate: null,
      totalExercises: 0,
      totalCorrect: 0,
      inferredLevel: 'beginner',
      userPreferences: null,
      totalStudyTimeSeconds: 0,
      words: {
        neeru: { correctCount: 1, incorrectCount: 0, lastSeen: 1 },
        hasi: { correctCount: 0, incorrectCount: 2, lastSeen: 1, meaning: 'hungry', meaningSource: 'exercise' },
      },
      vocabulary: { c: { word: 'mane', translation: 'house', firstSeen: 1 } },
      learningPlan: {
        goal: 'g',
        isDefault: false,
        createdAt: 0,
        updatedAt: 0,
        currentMilestoneId: null,
        milestones: [
          {
            id: 'm',
            title: 'm',
            status: 'in_progress',
            units: [
              {
                id: 'u1',
                title: 'u1',
                objectives: [],
                masteryCriteria: [],
                status: 'in_progress',
                detail: {
                  goalPhrases: [],
                  vocabulary: [{ native: 'ನೀರು', romanized: 'neeru', english: 'water' }],
                  grammar: [],
                  productionTasks: [],
                  dialogue: [],
                  exerciseProgression: [],
                  pitfalls: [],
                  uncertainties: [],
                },
              },
            ],
          },
        ],
      },
    }

    const saved = new Map<string, string>()
    vi.stubGlobal('window', {
      localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) },
    })

    const vocabulary = new LanguageMemoryStore('kannada', data).getVocabulary()

    expect(vocabulary.fromPlan).toEqual([{ native: 'ನೀರು', romanized: 'neeru', english: 'water', unitId: 'u1' }])
    expect(vocabulary.fromCards).toEqual([{ word: 'mane', translation: 'house', firstSeen: 1 }])
    expect(vocabulary.practised).toEqual([
      { word: 'hasi', meaning: 'hungry', needsLookup: false, correct: 0, incorrect: 2 },
      { word: 'neeru', meaning: 'water', needsLookup: true, correct: 1, incorrect: 0 },
    ])
  })
})
