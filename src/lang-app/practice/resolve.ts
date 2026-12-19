import { createSupabaseCompactionStore } from './compactions'
import type { CompactionRecord } from './compactions'
import { selectPracticeItems } from './select'
import type { PracticeStore } from './store'
import { createSupabasePracticeStore } from './store'
import type { PracticeSession } from './types'
import { createClient } from '@/lib/supabase/server'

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
  const sessions = await store.listForLanguage(userId, language)
  const withItems = async (session: PracticeSession): Promise<PracticeSession> => {
    const items = selectPracticeItems({
      compactions: await listCompactions(),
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

export async function resolvePracticeSession(language: string): Promise<ResolvedPractice> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return { status: 'unauthenticated' }
  return resolveSession({
    store: createSupabasePracticeStore(supabase),
    userId: data.user.id,
    language,
    now: Date.now(),
    listCompactions: () => createSupabaseCompactionStore(supabase).listForLanguage(data.user.id, language),
    random: Math.random,
  })
}
