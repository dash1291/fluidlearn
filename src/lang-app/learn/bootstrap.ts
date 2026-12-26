import type { SupabaseClient } from '@supabase/supabase-js'
import { getLanguage } from '@/lang-app/config'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { createSupabaseCompactionStore } from '@/lang-app/practice/compactions'
import type { ExtractItem } from '@/lang-app/practice/compactions'
import { loadPracticeNudge } from '@/lang-app/practice/nudge'
import type { PracticeNudge } from '@/lang-app/practice/nudge'
import { areasToWorkOn } from '@/lang-app/practice/session'
import { createSupabasePracticeStore, isSessionId } from '@/lang-app/practice/store'

export class UnsupportedLanguageError extends Error {
  constructor(language: string) {
    super(`Unsupported language: ${language}`)
    this.name = 'UnsupportedLanguageError'
  }
}

export interface LearnBootstrap {
  language: string
  languageName: string
  initialMessages: unknown[]
  initialMemory: LanguageMemoryData | null
  initialExtractItems: ExtractItem[]
  practiceHandoff: { sessionId: string; areaCount: number } | null
  practiceNudge: PracticeNudge
  initialTotalSeconds: number
}

export async function loadLearnBootstrap(
  supabase: SupabaseClient,
  userId: string,
  language: string,
  practiceSession?: string,
): Promise<LearnBootstrap> {
  const lang = getLanguage(language)
  if (!lang) throw new UnsupportedLanguageError(language)

  const [convResult, memResult, tResult, compactions] = await Promise.all([
    supabase.from('conversation_history').select('messages').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    supabase.from('language_memory').select('data').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    supabase.from('language_time').select('total_seconds').eq('user_id', userId).eq('language', lang.code).maybeSingle(),
    createSupabaseCompactionStore(supabase)
      .listForLanguage(userId, lang.code)
      .catch(() => []),
  ])

  const practiceStore = createSupabasePracticeStore(supabase)
  let practiceNudge: PracticeNudge = null
  let practiceHandoff: LearnBootstrap['practiceHandoff'] = null
  if (!isSessionId(practiceSession)) {
    practiceNudge = await loadPracticeNudge(compactions, () => practiceStore.listForLanguage(userId, lang.code), Date.now())
  } else {
    try {
      const session = await practiceStore.getById(userId, practiceSession)
      const areaCount = session?.finishedAt != null ? areasToWorkOn(session).length : 0
      if (areaCount > 0) practiceHandoff = { sessionId: practiceSession, areaCount }
    } catch {
      practiceHandoff = null
    }
  }

  return {
    language: lang.code,
    languageName: lang.name,
    initialMessages: convResult.data?.messages ?? [],
    initialMemory: memResult.data?.data ?? null,
    initialExtractItems: compactions.flatMap((c) => c.extract?.items ?? []),
    practiceHandoff,
    practiceNudge,
    initialTotalSeconds: tResult.data?.total_seconds ?? 0,
  }
}
