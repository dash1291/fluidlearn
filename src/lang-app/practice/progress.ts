import type { PracticeStore } from './store'

export interface PracticeProgress {
  answered: number
  size: number
}

export async function readProgress(store: PracticeStore, userId: string, sessionId: string): Promise<PracticeProgress | null> {
  const session = await store.getById(userId, sessionId)
  return session ? { answered: session.results.length, size: session.items.length } : null
}
