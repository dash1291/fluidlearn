import type { SupabaseClient } from '@supabase/supabase-js'
import { getLanguage } from '@/lang-app/config'
import { UnsupportedLanguageError } from '@/lang-app/learn/bootstrap'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { createSupabaseCompactionStore } from './compactions'
import { learnSummaryFrom } from './learnSummary'
import { practiceMaterial } from './material'
import { resolvePracticeSession } from './resolve'

export interface PracticeBootstrap {
  sessionId: string
  language: string
  languageName: string
  initialSize: number
  initialMessages: unknown[]
  initialAnswered: number
  initialMemory: LanguageMemoryData | null
  learnSummary: string | null
  material: string
  initialTotalSeconds: number
}

export interface PracticeBootstrapEmpty {
  empty: true
  initialTotalSeconds: number
}

export async function loadPracticeBootstrap(
  supabase: SupabaseClient,
  userId: string,
  language: string,
): Promise<PracticeBootstrap | PracticeBootstrapEmpty | null> {
  const lang = getLanguage(language)
  if (!lang) throw new UnsupportedLanguageError(language)

  const compactionsPending = createSupabaseCompactionStore(supabase).listForLanguage(userId, lang.code)

  const [resolved, memResult, convResult, timeResult, compactions] = await Promise.all([
    resolvePracticeSession({ supabase, userId, language: lang.code, compactions: compactionsPending }),
    supabase.from('language_memory').select('data').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    supabase.from('conversation_history').select('messages').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    supabase.from('language_time').select('total_seconds').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    compactionsPending.catch(() => []),
  ])
  if (resolved.status === 'unauthenticated') return null
  if (resolved.status === 'empty') return { empty: true, initialTotalSeconds: timeResult.data?.total_seconds ?? 0 }

  const memory = (memResult.data?.data as LanguageMemoryData | undefined) ?? null
  return {
    sessionId: resolved.session.id,
    language: lang.code,
    languageName: lang.name,
    initialSize: resolved.session.items.length,
    initialMessages: resolved.session.messages,
    initialAnswered: resolved.session.results.length,
    initialMemory: memory,
    learnSummary: learnSummaryFrom(convResult.data?.messages as unknown[] | null | undefined),
    material: practiceMaterial({ memory, compactions }),
    initialTotalSeconds: timeResult.data?.total_seconds ?? 0,
  }
}
