import type { CompactionRecord } from './compactions'
import { itemFacts, type ItemFacts } from './facts'
import { countedSessions, keyOfSessionItem, MIN_POOL, NEW_PER_SESSION, REVIEW_PER_SESSION, SESSION_SIZE, type PoolItem, poolFrom } from './pool'
import type { PracticeItem, PracticeSession } from './types'

export { itemKey, MIN_POOL, NEW_PER_SESSION, poolFrom, REVIEW_PER_SESSION, SESSION_SIZE } from './pool'
export type { PoolItem } from './pool'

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

function orderReview(candidates: PoolItem[], facts: Map<string, ItemFacts>, now: number, random: () => number): PoolItem[] {
  const factOf = (p: PoolItem) => facts.get(p.key)!
  const pastDue = candidates
    .filter((p) => factOf(p).needsPractice)
    .sort((a, b) => now - factOf(b).dueAt! - (now - factOf(a).dueAt!))
  const missed = candidates
    .filter((p) => !factOf(p).needsPractice && factOf(p).recentMisses > 0)
    .sort((a, b) => factOf(b).recentMisses - factOf(a).recentMisses || factOf(a).lastPractisedAt! - factOf(b).lastPractisedAt!)
  const rest = shuffled(candidates.filter((p) => !factOf(p).needsPractice && factOf(p).recentMisses === 0), random)
  return [...pastDue, ...missed, ...rest]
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
  now: number
  random: () => number
}): PracticeItem[] {
  const pool = poolFrom(args.compactions)
  if (pool.length < MIN_POOL) return []

  const past = countedSessions(args.sessions, args.currentSessionId)
  const practised = new Set<string>()
  for (const s of past) for (const key of practicedKeys(s)) practised.add(key)
  const lastSession = [...past].reverse().find((s) => s.results.length > 0)
  const lastKeys = lastSession ? practicedKeys(lastSession) : new Set<string>()

  const fresh = pool.filter((p) => !practised.has(p.key))
  const factsByKey = new Map(
    itemFacts({ compactions: args.compactions, sessions: args.sessions, currentSessionId: args.currentSessionId, now: args.now }).map((f) => [f.key, f]),
  )
  const review = orderReview(
    pool.filter((p) => practised.has(p.key) && !lastKeys.has(p.key)),
    factsByKey,
    args.now,
    args.random,
  )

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
