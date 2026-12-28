import type { LanguageMemoryData, LearningPlan, Phrase, VocabularyEntry } from './types'
import type { ExtractItem } from '../practice/compactions'
import { normaliseKey } from './normaliseKey'
import { buildMemoryContext } from './context'

export interface Vocabulary {
  fromPlan: (Phrase & { unitId: string })[]
  fromCards: VocabularyEntry[]
  practised: { word: string; meaning: string | null; needsLookup: boolean; correct: number; incorrect: number }[]
}

export function buildVocabulary(
  data: LanguageMemoryData | null | undefined,
  extractItems: ExtractItem[] = [],
): Vocabulary {
  const fromPlan: (Phrase & { unitId: string })[] = []
  for (const m of data?.learningPlan?.milestones ?? []) {
    for (const u of m.units ?? []) {
      if (u.status === 'pending' || !u.detail) continue
      for (const p of [...u.detail.goalPhrases, ...u.detail.vocabulary]) fromPlan.push({ ...p, unitId: u.id })
    }
  }
  const stored = Object.values(data?.vocabulary ?? {}).sort((a, b) => a.firstSeen - b.firstSeen)

  const meanings = new Map<string, string>()
  for (const p of fromPlan) {
    meanings.set(normaliseKey(p.native), p.english)
    meanings.set(normaliseKey(p.romanized), p.english)
  }
  for (const c of stored) meanings.set(normaliseKey(c.word), c.translation)

  const practised = Object.entries(data?.words ?? {})
    .map(([word, w]) => ({
      word,
      meaning: w.meaning ?? meanings.get(normaliseKey(word)) ?? null,
      // Meanings recorded before sources were tracked came from an unreliable
      // lookup and are checked once more.
      needsLookup: !w.meaning || !w.meaningSource,
      correct: w.correctCount,
      incorrect: w.incorrectCount,
    }))
    .sort((a, b) => b.incorrect - a.incorrect || b.correct - a.correct)

  const seen = new Set<string>()
  for (const p of fromPlan) seen.add(normaliseKey(p.native)).add(normaliseKey(p.romanized))
  for (const c of stored) {
    seen.add(normaliseKey(c.word))
    if (c.pronunciation) seen.add(normaliseKey(c.pronunciation))
  }
  for (const w of practised) seen.add(normaliseKey(w.word))

  const fromCards = [...stored]
  for (const item of extractItems) {
    const keys = [item.text, item.romanized].filter((k): k is string => !!k && !!normaliseKey(k)).map(normaliseKey)
    if (keys.length === 0 || keys.some((k) => seen.has(k))) continue
    keys.forEach((k) => seen.add(k))
    fromCards.push({
      word: item.text,
      translation: item.meaning,
      ...(item.romanized ? { pronunciation: item.romanized } : {}),
      firstSeen: 0,
    })
  }
  return { fromPlan, fromCards, practised }
}

// The browser's read model of the learner's memory. The server writes the row;
// the client replaces this copy with what it reads back.
export class LanguageMemoryStore {
  private data: LanguageMemoryData | null
  private studyStartTime: number | null = null

  constructor(initialData?: LanguageMemoryData | null) {
    this.data = initialData ?? null
  }

  replace(data: LanguageMemoryData | null): void {
    this.data = data
  }

  getData(): LanguageMemoryData | null {
    return this.data
  }

  getPlan(): LearningPlan | null {
    return this.data?.learningPlan ?? null
  }

  getContext(): string | null {
    return buildMemoryContext(this.data)
  }

  getPreferences(): string | null {
    return this.data?.userPreferences ?? null
  }

  // Everything the learner has met so far: phrases from units they have
  // started, words shown on vocabulary cards, and words scored in exercises.
  getVocabulary(extractItems: ExtractItem[] = []): Vocabulary {
    return buildVocabulary(this.data, extractItems)
  }

  startStudyTimer(): void {
    this.studyStartTime = Date.now()
  }

  // Seconds since the timer started; the caller reports them to track-time.
  pauseStudyTimer(): number {
    if (!this.studyStartTime) return 0
    const elapsed = Math.floor((Date.now() - this.studyStartTime) / 1000)
    this.studyStartTime = null
    return Math.max(elapsed, 0)
  }
}
