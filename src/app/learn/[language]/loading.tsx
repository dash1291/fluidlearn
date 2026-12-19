'use client'

import { useParams } from 'next/navigation'
import { getLanguage } from '@/lang-app/config'
import { Footer } from '@/app/components/Footer'
import { LearnHeader } from './LearnHeader'

export default function Loading() {
  const { language } = useParams<{ language: string }>()
  const lang = getLanguage(language)
  if (!lang) return null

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
