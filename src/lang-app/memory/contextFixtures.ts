import type { LanguageMemoryData, LearningPlan } from './types'

export const NOW = Date.UTC(2026, 11, 20, 12, 0, 0)
const DAY = 86_400_000

const base: LanguageMemoryData = {
  sessionCount: 0,
  lastSessionDate: null,
  totalExercises: 0,
  totalCorrect: 0,
  inferredLevel: 'beginner',
  words: {},
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: null,
}

export const newLearner: LanguageMemoryData = { ...base }

const withDetail: LearningPlan = {
  goal: 'order food and chat with in-laws',
  isDefault: false,
  level: 'beginner',
  brief: { register: 'polite' },
  pronunciationRules: ['Retroflex ள் is tongue-curled', 'Aspirated stops are plain in Tamil'],
  cultureNotes: ['Use the respectful form with elders'],
  designedBy: 'test',
  milestones: [
    {
      id: 'm1',
      title: 'Greetings',
      description: 'd',
      status: 'completed',
      units: [{ id: 'm1u1', title: 'Hello', objectives: ['greet'], masteryCriteria: ['greets'], status: 'completed' }],
    },
    {
      id: 'm2',
      title: 'Food',
      description: 'd',
      status: 'in_progress',
      units: [
        {
          id: 'm2u1',
          title: 'Ordering',
          objectives: ['order a meal', 'ask the price'],
          masteryCriteria: ['orders unaided', 'understands the price'],
          status: 'in_progress',
          detail: {
            goalPhrases: [
              { native: 'எனக்கு தோசை வேண்டும்', romanized: 'enakku dosai vendum', english: 'I want a dosa', note: 'polite' },
              { native: 'எவ்வளவு', romanized: 'evvalavu', english: 'how much' },
            ],
            grammar: [
              {
                pattern: 'X-kku Y vendum',
                meaning: 'I want Y',
                buildsOn: 'm1u1',
                trap: 'Do not use the nominative for the wanter',
                examples: [{ native: 'அவனுக்கு தண்ணீர் வேண்டும்', romanized: 'avanukku thanneer vendum', english: 'He wants water' }],
              },
              { pattern: 'Y evvalavu', meaning: 'how much is Y', examples: [] },
            ],
            vocabulary: [{ native: 'சாம்பார்', romanized: 'saambaar', english: 'sambar' }],
            productionTasks: ['Order two dosas', 'Ask the price of coffee'],
            dialogue: [{ speaker: 'Waiter', native: 'என்ன வேண்டும்?', romanized: 'enna vendum?', english: 'What do you want?' }],
            exerciseProgression: ['flashcards', 'fill blank', 'role play'],
            pitfalls: ['Dropping the dative suffix'],
            uncertainties: ['Regional word for tiffin'],
          },
        },
        { id: 'm2u2', title: 'Paying', objectives: ['pay'], masteryCriteria: ['pays'], status: 'pending' },
      ],
    },
    { id: 'm3', title: 'Travel', description: 'd', status: 'pending', units: [] },
  ],
  currentMilestoneId: 'm2',
  currentUnitId: 'm2u1',
  createdAt: 1,
  updatedAt: NOW - 3 * DAY,
}

export const activeLearner: LanguageMemoryData = {
  ...base,
  sessionCount: 7,
  lastSessionDate: NOW - 4 * DAY - 3600_000,
  totalExercises: 40,
  totalCorrect: 25,
  inferredLevel: 'intermediate',
  userPreferences: 'Use romanisation only.\nKeep replies short.',
  words: {
    தோசை: { correctCount: 1, incorrectCount: 4, lastSeen: NOW - DAY },
    vendum: { correctCount: 0, incorrectCount: 2, lastSeen: NOW - DAY },
    vanakkam: { correctCount: 5, incorrectCount: 0, lastSeen: NOW - DAY },
    a: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    b: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    c: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    d: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    e: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    f: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    g: { correctCount: 0, incorrectCount: 1, lastSeen: 1 },
    h: { correctCount: 0, incorrectCount: 3, lastSeen: 1 },
  },
  learningPlan: withDetail,
}

export const planWithoutDetail: LanguageMemoryData = {
  ...base,
  learningPlan: {
    ...withDetail,
    pronunciationRules: [],
    cultureNotes: [],
    milestones: [
      {
        id: 'm1',
        title: 'Basics',
        description: 'd',
        status: 'in_progress',
        units: [
          { id: 'm1u1', title: 'Hello', objectives: ['greet'], masteryCriteria: [], status: 'in_progress' },
          { id: 'm1u2', title: 'Bye', objectives: [], masteryCriteria: ['says bye'], status: 'pending' },
        ],
      },
    ],
    currentMilestoneId: 'm1',
    currentUnitId: 'm1u1',
  },
}
