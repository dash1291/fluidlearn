import type { PracticeStore } from './store'

export async function abandonSession(store: PracticeStore, userId: string, sessionId: string, now: number): Promise<number> {
  const outcome = await store.abandon(userId, sessionId, now)
  if (outcome === 'not_found') return 404
  if (outcome === 'finished') return 409
  return 200
}
