import type { CompactionRecord } from './compactions'
import { selectPracticeItems } from './select'
import type { PracticeStore } from './store'
import { createSupabasePracticeStore } from './store'
import type { PracticeSession } from './types'
import type { SupabaseClient } from '@supabase/supabase-js'

export type ResolvedPractice =
  | { status: 'ready'; session: PracticeSession; resumed: boolean }
  | { status: 'empty' }
  | { status: 'unauthenticated' }

export async function resolveSession(args: {
  store: PracticeStore
  userId: string
  language: string
  now: number
  listCompactions: () => Promise<CompactionRecord[]>
  random: () => number
}): Promise<ResolvedPractice> {
  const { store, userId, language, now, listCompactions, random } = args
  const sessions = await store.listForLanguage(userId, language)
  const chooseItems = async (currentSessionId: string) =>
    selectPracticeItems({ compactions: await listCompactions(), sessions, currentSessionId, now, random })
  const unfinished = sessions.filter((s) => s.finishedAt === null && s.abandonedAt === null)
  const latest = unfinished[unfinished.length - 1]
  if (latest && latest.items.length > 0) return { status: 'ready', session: latest, resumed: true }
  const items = await chooseItems(latest?.id ?? '')
  if (items.length === 0) return { status: 'empty' }
  if (latest) {
    await store.saveMessages(userId, latest.id, [])
    await store.setItems(userId, latest.id, items)
    return { status: 'ready', session: { ...latest, messages: [], items }, resumed: false }
  }
  const created = await store.create(userId, language, now)
  await store.setItems(userId, created.id, items)
  return { status: 'ready', session: { ...created, items }, resumed: false }
}

export async function resolvePracticeSession(args: {
  supabase: SupabaseClient
  userId: string
  language: string
  compactions: Promise<CompactionRecord[]>
}): Promise<ResolvedPractice> {
  const { supabase, userId, language, compactions } = args
  return resolveSession({
    store: createSupabasePracticeStore(supabase),
    userId,
    language,
    now: Date.now(),
    listCompactions: () => compactions,
    random: Math.random,
  })
}
