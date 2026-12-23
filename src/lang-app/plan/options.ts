// Stored plans are keyed by these ids. Changing an option's goalText or
// levelText requires a new id, otherwise learners would receive plans designed
// for the old wording. Each list holds at most 4 entries, the limit of ask_choice.

export interface GoalOption {
  id: string
  label: string
  goalText: string
  isDefault?: boolean
}

export interface LevelOption {
  id: string
  label: string
  levelText: string
}

export const GOAL_OPTIONS: GoalOption[] = [
  {
    id: 'everyday-conversation',
    label: 'Everyday conversation',
    goalText: 'Hold everyday conversations: greetings, small talk, shopping, eating out and getting around.',
    isDefault: true,
  },
  {
    id: 'travel',
    label: 'Travel',
    goalText: 'Get by on a trip: transport, directions, accommodation, eating out, shopping and emergencies.',
  },
  {
    id: 'family-and-friends',
    label: 'Family and friends',
    goalText: 'Talk with family, a partner or friends who speak the language, in a warm, informal register.',
  },
  {
    id: 'work',
    label: 'Work',
    goalText: 'Use the language at work: introductions, meetings, everyday office talk and polite written messages.',
  },
]

export const LEVEL_OPTIONS: LevelOption[] = [
  { id: 'beginner', label: 'Complete beginner', levelText: 'Complete beginner with no prior study.' },
  {
    id: 'few-words',
    label: 'Know a few words',
    levelText: 'Knows a few words and set phrases but cannot form sentences.',
  },
  {
    id: 'understands-some',
    label: "Understand some, can't speak much",
    levelText: 'Understands some of the spoken language but can say very little.',
  },
  {
    id: 'simple-conversation',
    label: 'Can hold a simple conversation',
    levelText: 'Can hold a simple conversation with frequent gaps in vocabulary and grammar.',
  },
]

export const findGoalOption = (id: unknown) => GOAL_OPTIONS.find(o => o.id === id)
export const findLevelOption = (id: unknown) => LEVEL_OPTIONS.find(o => o.id === id)
