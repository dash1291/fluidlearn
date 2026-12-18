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
}): Promise<ResolvedPractice> {
  const { store, userId, language, now } = args
  const sessions = await store.listForLanguage(userId, language)
  const unfinished = sessions.filter((s) => s.finishedAt === null && s.abandonedAt === null)
  const latest = unfinished[unfinished.length - 1]
  if (latest && latest.items.length > 0) return { status: 'ready', session: latest, resumed: true }
  if (latest) {
    await store.saveMessages(userId, latest.id, [])
    return { status: 'ready', session: { ...latest, messages: [] }, resumed: false }
  }
  return { status: 'ready', session: await store.create(userId, language, now), resumed: false }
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
  })
}
