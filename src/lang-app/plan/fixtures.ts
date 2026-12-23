import type { DesignedPlan, UnitDetail } from '@/lang-app/memory/types'

export const roadmap: DesignedPlan = {
  goal: 'order food',
  isDefault: false,
  level: 'beginner',
  brief: {},
  pronunciationRules: [],
  cultureNotes: [],
  designedBy: 'test',
  milestones: [
    {
      id: 'm1',
      title: 'Basics',
      description: '',
      units: [
        { id: 'm1u1', title: 'Greetings', objectives: ['greet'], masteryCriteria: ['greets'] },
        { id: 'm1u2', title: 'Ordering', objectives: ['order'], masteryCriteria: ['orders'] },
      ],
    },
  ],
}

export const detail: UnitDetail = {
  goalPhrases: [{ native: 'a', romanized: 'a', english: 'a' }],
  grammar: [],
  vocabulary: [],
  productionTasks: [],
  dialogue: [],
  exerciseProgression: [],
  pitfalls: [],
  uncertainties: [],
}

export const request = { goal: 'order food', isDefault: false, level: 'beginner', brief: {}, learnerContext: null }
