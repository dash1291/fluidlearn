import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { loadPracticeBootstrap } from '@/lang-app/practice/bootstrap'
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

  const bootstrap = await loadPracticeBootstrap(supabase, user.id, lang.code)
  if (!bootstrap) redirect(`/login?next=${encodeURIComponent(`/learn/${lang.code}/practice`)}`)
  if ('empty' in bootstrap) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
        <LearnHeader language={lang} active="practice" initialTotalSeconds={bootstrap.initialTotalSeconds} />
        <div style={{ flex: 1, overflow: 'auto' }}>
          <p>Nothing to practise yet. Keep learning and come back.</p>
          <Link className="btn-primary" href={`/learn/${lang.code}`}>Back to Learn</Link>
        </div>
        <Footer />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <LearnHeader
        language={lang}
        active="practice"
        initialTotalSeconds={bootstrap.initialTotalSeconds}
      />
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <PracticeClient
          key={bootstrap.sessionId}
          language={lang.code}
          languageName={lang.name}
          sessionId={bootstrap.sessionId}
          initialSize={bootstrap.initialSize}
          initialMessages={bootstrap.initialMessages}
          initialAnswered={bootstrap.initialAnswered}
          initialMemory={bootstrap.initialMemory}
          learnSummary={bootstrap.learnSummary}
          material={bootstrap.material}
        />
      </div>
      <Footer />
    </div>
  )
}
