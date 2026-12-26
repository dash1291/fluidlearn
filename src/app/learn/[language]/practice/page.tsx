import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { practiceMaterial } from '@/lang-app/practice/material'
import { learnSummaryFrom } from '@/lang-app/practice/learnSummary'
import { resolvePracticeSession } from '@/lang-app/practice/resolve'
import { createSupabaseCompactionStore } from '@/lang-app/practice/compactions'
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

  const compactionsPending = createSupabaseCompactionStore(supabase).listForLanguage(user.id, lang.code)

  const [resolved, memResult, convResult, timeResult, compactions] = await Promise.all([
    resolvePracticeSession({ supabase, userId: user.id, language: lang.code, compactions: compactionsPending }),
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
    supabase
      .from('language_time')
      .select('total_seconds')
      .eq('user_id', user.id)
      .eq('language', lang.code)
      .maybeSingle(),
    compactionsPending.catch(() => []),
  ])
  if (resolved.status === 'unauthenticated') redirect(`/login?next=${encodeURIComponent(`/learn/${lang.code}/practice`)}`)

  const initialTotalSeconds = timeResult.data?.total_seconds ?? 0
  if (resolved.status === 'empty') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
        <LearnHeader language={lang} active="practice" initialTotalSeconds={initialTotalSeconds} />
        <div style={{ flex: 1, overflow: 'auto' }}>
          <p>Nothing to practise yet. Keep learning and come back.</p>
          <Link className="btn-primary" href={`/learn/${lang.code}`}>Back to Learn</Link>
        </div>
        <Footer />
      </div>
    )
  }
  const memory = (memResult.data?.data as LanguageMemoryData | undefined) ?? null
  const material = practiceMaterial({ memory, compactions })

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
