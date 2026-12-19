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
      pool.push({ key, entry })
    }
  }
  return pool
}

function keyOfSessionItem(item: PracticeItem): string {
  return item.sourceKey ?? itemKey(item.kind === 'word' ? item.word : item.pattern)
}

function practicedKeys(session: PracticeSession): Set<string> {
  const keys = new Set<string>()
  for (const r of session.results) {
    const item = session.items.find((i) => i.id === r.itemId)
    if (item) keys.add(keyOfSessionItem(item))
  }
  return keys
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function toSessionItem({ key, entry }: PoolItem, index: number): PracticeItem {
  const id = `item-${index + 1}`
  if (entry.kind === 'pattern') {
    return { id, kind: 'pattern', pattern: entry.text, meaning: entry.meaning, examples: [], sourceKey: key }
  }
  return {
    id,
    kind: 'word',
    word: entry.text,
    translation: entry.meaning,
    ...(entry.romanized ? { pronunciation: entry.romanized } : {}),
    sourceKey: key,
  }
}

export function selectPracticeItems(args: {
  compactions: CompactionRecord[]
  sessions: PracticeSession[]
  currentSessionId: string
  random: () => number
}): PracticeItem[] {
  const pool = poolFrom(args.compactions)
  if (pool.length < MIN_POOL) return []

  const past = args.sessions
    .filter((s) => s.id !== args.currentSessionId && (s.finishedAt !== null || s.abandonedAt !== null))
    .sort((a, b) => a.startedAt - b.startedAt)
  const practised = new Set<string>()
  for (const s of past) for (const key of practicedKeys(s)) practised.add(key)
  const lastSession = [...past].reverse().find((s) => s.results.length > 0)
  const lastKeys = lastSession ? practicedKeys(lastSession) : new Set<string>()

  const fresh = pool.filter((p) => !practised.has(p.key))
  const review = shuffled(pool.filter((p) => practised.has(p.key) && !lastKeys.has(p.key)), args.random)

  let newCount = Math.min(NEW_PER_SESSION, fresh.length)
  let reviewCount = Math.min(REVIEW_PER_SESSION, review.length)
  reviewCount = Math.min(review.length, reviewCount + Math.max(0, NEW_PER_SESSION - newCount), SESSION_SIZE - newCount)
  newCount = Math.min(fresh.length, newCount + Math.max(0, REVIEW_PER_SESSION - reviewCount), SESSION_SIZE - reviewCount)

  const chosen = [...fresh.slice(0, newCount), ...review.slice(0, reviewCount)]
  if (chosen.length < SESSION_SIZE) {
    const repeat = shuffled(pool.filter((p) => lastKeys.has(p.key)), args.random)
    chosen.push(...repeat.slice(0, SESSION_SIZE - chosen.length))
  }
  return chosen.map(toSessionItem)
}
