import type { PracticeStore } from './store'
import type { PracticeItem, PracticeResult, PracticeSession } from './types'

export const DAY = 24 * 60 * 60 * 1000

export function word(w: string): PracticeItem {
  return { id: `word:${w}`, kind: 'word', word: w, translation: `${w} in English` }
}

export function result(itemId: string, correct: boolean, at: number, causeItemId: string | null = null): PracticeResult {
  return {
    itemId,
    correct,
    answer: 'given',
    correctForm: 'expected',
    correction: '',
    causeItemId: correct ? null : causeItemId,
    missNote: correct ? '' : 'note',
    at,
  }
}

export function finished(results: PracticeResult[], items: PracticeItem[] = []): PracticeSession {
  const last = Math.max(...results.map((r) => r.at))
  return {
    id: `s${last}`,
    items,
    results,
    messages: [],
    startedAt: 0,
    finishedAt: last,
    abandonedAt: null,
    score: results.filter((r) => r.correct).length,
  }
}

export async function createWithItems(
  store: PracticeStore,
  userId: string,
  language: string,
  items: PracticeItem[],
  now: number,
): Promise<PracticeSession> {
  const created = await store.create(userId, language, now)
  await store.setItems(userId, created.id, items)
  return { ...created, items }
}
