import type { CompactionRecord } from './compactions'
import { selectPracticeItems } from './select'
import type { PracticeStore } from './store'
import { createSupabasePracticeStore } from './store'
import type { PracticeSession } from './types'
import type { SupabaseClient } from '@supabase/supabase-js'

export type ResolvedPractice =
  | { status: 'ready'; session: PracticeSession; resumed: boolean }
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
  const [sessions, compactions] = await Promise.all([store.listForLanguage(userId, language), listCompactions()])
  const withItems = async (session: PracticeSession): Promise<PracticeSession> => {
    const items = selectPracticeItems({
      compactions,
      sessions,
      currentSessionId: session.id,
      random,
    })
    if (items.length === 0) return session
    await store.setItems(userId, session.id, items)
    return { ...session, items }
  }
  const unfinished = sessions.filter((s) => s.finishedAt === null && s.abandonedAt === null)
  const latest = unfinished[unfinished.length - 1]
  if (latest && latest.items.length > 0) return { status: 'ready', session: latest, resumed: true }
  if (latest) {
    await store.saveMessages(userId, latest.id, [])
    return { status: 'ready', session: await withItems({ ...latest, messages: [] }), resumed: false }
  }
  return { status: 'ready', session: await withItems(await store.create(userId, language, now)), resumed: false }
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
