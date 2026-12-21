import type { CompactionRecord, ExtractItem } from './compactions'
import type { PracticeItem, PracticeSession } from './types'

export const SESSION_SIZE = 10
export const NEW_PER_SESSION = 6
export const REVIEW_PER_SESSION = 4
export const MIN_POOL = 5

export function itemKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .trim()
}

export interface PoolItem {
  key: string
  entry: ExtractItem
  learnedAt: number
}

export function poolFrom(compactions: CompactionRecord[]): PoolItem[] {
  const seen = new Set<string>()
  const pool: PoolItem[] = []
  const ordered = compactions.map((c, index) => ({ c, index })).sort((a, b) => a.c.createdAt - b.c.createdAt || a.index - b.index)
  for (const { c } of ordered) {
    for (const entry of c.extract?.items ?? []) {
      const key = itemKey(entry.text)
      if (!key || seen.has(key)) continue
      seen.add(key)
      pool.push({ key, entry, learnedAt: c.createdAt })
    }
  }
  return pool
}

export function countedSessions(sessions: PracticeSession[], currentSessionId?: string): PracticeSession[] {
  return sessions
    .filter((s) => s.id !== currentSessionId && (s.finishedAt !== null || s.abandonedAt !== null))
    .sort((a, b) => a.startedAt - b.startedAt)
}

export function keyOfSessionItem(item: PracticeItem): string {
  return item.sourceKey ?? itemKey(item.kind === 'word' ? item.word : item.pattern)
}
