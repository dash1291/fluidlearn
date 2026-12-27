import { describe, expect, it } from 'vitest'
import { LanguageMemoryStore, buildVocabulary } from './store'
import { recordVocabulary } from './progress'
import type { LanguageMemoryData } from './types'

describe('getVocabulary', () => {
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

    const vocabulary = new LanguageMemoryStore(data).getVocabulary()

    expect(vocabulary.fromPlan).toEqual([{ native: 'ನೀರು', romanized: 'neeru', english: 'water', unitId: 'u1' }])
    expect(vocabulary.fromCards).toEqual([{ word: 'mane', translation: 'house', firstSeen: 1 }])
    expect(vocabulary.practised).toEqual([
      { word: 'hasi', meaning: 'hungry', needsLookup: false, correct: 0, incorrect: 2 },
      { word: 'neeru', meaning: 'water', needsLookup: true, correct: 1, incorrect: 0 },
    ])
  })
})

describe('buildVocabulary with extract items', () => {
  const base = (): LanguageMemoryData => ({
    sessionCount: 0,
    lastSessionDate: null,
    totalExercises: 0,
    totalCorrect: 0,
    inferredLevel: 'beginner',
    userPreferences: null,
    totalStudyTimeSeconds: 0,
    words: { Neeru: { correctCount: 1, incorrectCount: 0, lastSeen: 1 } },
    vocabulary: {
      mane: { word: 'mane', translation: 'house', firstSeen: 1 },
      vanakkam: { word: 'vanakkam', translation: 'hello', firstSeen: 2 },
    },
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
                vocabulary: [{ native: 'பால்', romanized: 'paal', english: 'milk' }],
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
  })

  it('adds extract items that are new and keeps the existing entry when a key is already there', () => {
    const vocabulary = buildVocabulary(base(), [
      { kind: 'word', text: ' MANE ', meaning: 'home' },
      { kind: 'word', text: 'தண்ணீர்', romanized: 'thanneer', meaning: 'water' },
    ])

    expect(vocabulary.fromCards.map((c) => [c.word, c.translation])).toEqual([
      ['mane', 'house'],
      ['vanakkam', 'hello'],
      ['தண்ணீர்', 'water'],
    ])
  })

  it('matches an item on its romanized text against plan, cards and practised words', () => {
    const vocabulary = buildVocabulary(base(), [
      { kind: 'word', text: 'பால்', meaning: 'milk' },
      { kind: 'phrase', text: 'வணக்கம்', romanized: 'Vanakkam', meaning: 'hello' },
      { kind: 'word', text: 'நீர்', romanized: 'neeru', meaning: 'water' },
    ])

    expect(vocabulary.fromCards.map((c) => c.word)).toEqual(['mane', 'vanakkam'])
  })

  it('adds an item once when the extracts repeat it', () => {
    const item = { kind: 'word' as const, text: 'sari', meaning: 'ok' }

    expect(buildVocabulary(base(), [item, { ...item, text: 'SARI' }]).fromCards.map((c) => c.word)).toEqual([
      'mane',
      'vanakkam',
      'sari',
    ])
  })

  it('counts a lesson example recorded as a card only once', () => {
    const data = recordVocabulary(base(), [{ word: 'Vanakkam', translation: 'hello again' }, { word: 'nandri', translation: 'thanks' }])

    expect(buildVocabulary(data).fromCards.map((c) => [c.word, c.translation])).toEqual([
      ['mane', 'house'],
      ['vanakkam', 'hello'],
      ['nandri', 'thanks'],
    ])
  })
})

describe('LanguageMemoryStore', () => {
  it('is a read model: replace swaps the data every getter reads', () => {
    const store = new LanguageMemoryStore()
    expect(store.getData()).toBeNull()
    expect(store.getPlan()).toBeNull()
    const data: LanguageMemoryData = {
      sessionCount: 2,
      lastSessionDate: 1,
      totalExercises: 0,
      totalCorrect: 0,
      inferredLevel: 'beginner',
      userPreferences: '- romanised',
      totalStudyTimeSeconds: 0,
      words: {},
      learningPlan: null,
    }
    store.replace(data)
    expect(store.getPreferences()).toBe('- romanised')
    expect(store.getContext()).toContain('Sessions completed: 2')
    store.replace(null)
    expect(store.getData()).toBeNull()
  })

  it('the study timer reports elapsed seconds and writes nothing', () => {
    const store = new LanguageMemoryStore()
    expect(store.pauseStudyTimer()).toBe(0)
    store.startStudyTimer()
    expect(store.pauseStudyTimer()).toBeGreaterThanOrEqual(0)
    expect(store.getData()).toBeNull()
  })
})
