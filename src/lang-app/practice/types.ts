export interface WordItem {
  id: string
  kind: 'word'
  word: string
  translation: string
  pronunciation?: string
  sourceKey?: string
}

export interface PatternItem {
  id: string
  kind: 'pattern'
  unitId?: string
  pattern: string
  meaning: string
  examples: { native: string; romanized: string; english: string }[]
  trap?: string
  sourceKey?: string
}

export type PracticeItem = WordItem | PatternItem

export interface PracticeResult {
  itemId: string
  correct: boolean
  answer: string
  correctForm: string
  correction: string
  causeItemId: string | null
  missNote: string
  cardToolCallId?: string
  at: number
}

export interface PracticeMessage {
  role: 'user' | 'assistant' | 'tool'
  content: unknown
}

export interface PracticeSession {
  id: string
  items: PracticeItem[]
  results: PracticeResult[]
  messages: PracticeMessage[]
  startedAt: number
  finishedAt: number | null
  abandonedAt: number | null
  score: number | null
}

export interface PracticeSessionRow {
  id: string
  user_id: string
  language: string
  created_at: string
  finished_at: string | null
  abandoned_at?: string | null
  items: PracticeItem[]
  results: PracticeResult[]
  messages: PracticeMessage[]
  score: number | null
}
