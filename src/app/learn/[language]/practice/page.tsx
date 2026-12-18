import { notFound, redirect } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { readMarker } from '@/lang-app/practice/marker'
import { practiceMaterial } from '@/lang-app/practice/material'
import { learnSummaryFrom } from '@/lang-app/practice/learnSummary'
import { resolvePracticeSession } from '@/lang-app/practice/resolve'
import { createSupabaseCompactionStore } from '@/lang-app/practice/compactions'
import { createSupabasePracticeStore } from '@/lang-app/practice/store'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { createClient } from '@/lib/supabase/server'
import { Footer } from '@/app/components/Footer'
import { LearnHeader } from '../LearnHeader'
import { PracticeClient } from './PracticeClient'

export const dynamic = 'force-dynamic'

interface Props {
  params: Promise<{ language: string }>
}

export default async function PracticePage({ params }: Props) {
  const { language } = await params
  const lang = getLanguage(language)
  if (!lang) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/learn/${lang.code}/practice`)}`)

  const [resolved, memResult, convResult, finishedSessions, timeResult, compactions, marker] = await Promise.all([
    resolvePracticeSession(lang.code),
    supabase
      .from('language_memory')
      .select('data')
      .eq('user_id', user.id)
      .eq('language', lang.code)
      .maybeSingle(),
    supabase
      .from('conversation_history')
      .select('messages')
      .eq('user_id', user.id)
      .eq('language', lang.code)
      .maybeSingle(),
    createSupabasePracticeStore(supabase)
      .listForLanguage(user.id, lang.code)
      .then((sessions) => sessions.filter((s) => s.finishedAt !== null || s.abandonedAt !== null))
      .catch(() => []),
    supabase
      .from('language_time')
      .select('total_seconds')
      .eq('user_id', user.id)
      .eq('language', lang.code)
      .maybeSingle(),
    createSupabaseCompactionStore(supabase)
      .listForLanguage(user.id, lang.code)
      .catch(() => []),
    readMarker(supabase, user.id, lang.code),
  ])
  if (resolved.status === 'unauthenticated') redirect(`/login?next=${encodeURIComponent(`/learn/${lang.code}/practice`)}`)

  const initialTotalSeconds = timeResult.data?.total_seconds ?? 0
  const memory = (memResult.data?.data as LanguageMemoryData | undefined) ?? null
  const material = practiceMaterial({
    memory, messages: convResult.data?.messages ?? null,
    sessions: finishedSessions,
    compactions,
    extractedThrough: marker.marker,
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <LearnHeader
        language={lang}
        active="practice"
        initialTotalSeconds={initialTotalSeconds}
      />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <PracticeClient
          key={resolved.session.id}
          language={lang.code}
          languageName={lang.name}
          sessionId={resolved.session.id}
          initialSize={resolved.session.items.length}
          initialMessages={resolved.session.messages}
          initialAnswered={resolved.session.results.length}
          initialMemory={memory}
          learnSummary={learnSummaryFrom(convResult.data?.messages as unknown[] | null | undefined)}
          material={material}
        />
      </div>
      <Footer />
    </div>
  )
}
