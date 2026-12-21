import { notFound } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { createClient } from '@/lib/supabase/server'
import { LearnClient } from './LearnClient'
import { LearnHeader } from './LearnHeader'
import { Footer } from '@/app/components/Footer'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { areasToWorkOn } from '@/lang-app/practice/session'
import { createSupabaseCompactionStore } from '@/lang-app/practice/compactions'
import type { ExtractItem } from '@/lang-app/practice/compactions'
import { loadPracticeNudge } from '@/lang-app/practice/nudge'
import type { PracticeNudge } from '@/lang-app/practice/nudge'
import { createSupabasePracticeStore, isSessionId } from '@/lang-app/practice/store'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ language: string }>
  searchParams: Promise<{ practiceSession?: string | string[] }>
}

export default async function LearnPage({ params, searchParams }: Props) {
  const { language } = await params
  const { practiceSession } = await searchParams
  const lang = getLanguage(language)
  if (!lang) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let initialMessages: unknown[] = []
  let initialMemory: LanguageMemoryData | null = null
  let timeResult = null
  let extractItems: ExtractItem[] = []
  let practiceHandoff: { sessionId: string; areaCount: number } | null = null

  let practiceNudge: PracticeNudge = null

  if (user) {
    const [convResult, memResult, tResult, compactions] = await Promise.all([
      supabase
        .from('conversation_history')
        .select('messages')
        .eq('user_id', user.id)
        .eq('language', lang.code)
        .maybeSingle(),
      supabase
        .from('language_memory')
        .select('data')
        .eq('user_id', user.id)
        .eq('language', lang.code)
        .maybeSingle(),
      supabase
        .from('language_time')
        .select('total_seconds')
        .eq('user_id', user.id)
        .eq('language', lang.code)
        .maybeSingle(),
      createSupabaseCompactionStore(supabase)
        .listForLanguage(user.id, lang.code)
        .catch(() => []),
    ])
    initialMessages = convResult.data?.messages ?? []
    initialMemory = memResult.data?.data ?? null
    timeResult = tResult

    extractItems = compactions.flatMap(c => c.extract?.items ?? [])

    const practiceStore = createSupabasePracticeStore(supabase)
    if (!isSessionId(practiceSession)) {
      practiceNudge = await loadPracticeNudge(compactions, () => practiceStore.listForLanguage(user.id, lang.code), Date.now())
    }
    if (isSessionId(practiceSession)) {
      try {
        const session = await practiceStore.getById(user.id, practiceSession)
        const areaCount = session?.finishedAt != null ? areasToWorkOn(session).length : 0
        if (areaCount > 0) practiceHandoff = { sessionId: practiceSession, areaCount }
      } catch {
        practiceHandoff = null
      }
    }
  }

  const initialTotalSeconds = timeResult?.data?.total_seconds ?? 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <LearnHeader
        language={lang}
        active="learn"
        initialTotalSeconds={initialTotalSeconds}
      />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <LearnClient
          language={lang.code}
          languageName={lang.name}
          initialMessages={initialMessages}
          initialMemory={initialMemory}
          initialExtractItems={extractItems}
          practiceHandoff={practiceHandoff}
          practiceNudge={practiceNudge}
          authenticated={!!user}
        />
      </div>
      <Footer />
    </div>
  )
}
