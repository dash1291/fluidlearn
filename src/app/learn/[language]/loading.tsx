import { notFound } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { Footer } from '@/app/components/Footer'
import { LearnHeader } from './LearnHeader'

interface Props {
  params: Promise<{ language: string }>
}

export default async function Loading({ params }: Props) {
  const { language } = await params
  const lang = getLanguage(language)
  if (!lang) notFound()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh' }}>
      <LearnHeader language={lang} active={null} initialTotalSeconds={null} />
      <div
        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        role="status"
        aria-label="Loading"
      >
        <div className="dot-flashing" />
      </div>
      <Footer />
    </div>
  )
}
