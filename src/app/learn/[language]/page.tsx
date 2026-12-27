import { notFound } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { loadLearnBootstrap } from '@/lang-app/learn/bootstrap'
import { createClient } from '@/lib/supabase/server'
import { LearnClient } from './LearnClient'
import { LearnHeader } from './LearnHeader'
import { Footer } from '@/app/components/Footer'
import { isSessionId } from '@/lang-app/practice/store'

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

  const bootstrap = user
    ? await loadLearnBootstrap(supabase, user.id, lang.code, isSessionId(practiceSession) ? practiceSession : undefined)
    : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <LearnHeader
        language={lang}
        active="learn"
        initialTotalSeconds={bootstrap?.initialTotalSeconds ?? 0}
      />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <LearnClient
          language={lang.code}
          languageName={lang.name}
          initialMessages={bootstrap?.initialMessages ?? []}
          initialMemory={bootstrap?.initialMemory ?? null}
          initialExtractItems={bootstrap?.initialExtractItems ?? []}
          practiceHandoff={bootstrap?.practiceHandoff ?? null}
          practiceNudge={bootstrap?.practiceNudge ?? null}
          authenticated={!!user}
        />
      </div>
      <Footer />
    </div>
  )
}
