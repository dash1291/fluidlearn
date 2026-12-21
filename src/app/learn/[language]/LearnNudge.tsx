'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { PracticeNudge } from '@/lang-app/practice/nudge'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const dismissKey = (language: string, nudge: 'practise' | 'learn') => `learn-nudge-dismissed:${language}:${nudge}`

export function LearnNudge({ nudge, language, fromPractice }: { nudge: PracticeNudge; language: string; fromPractice: boolean }) {
  const [dismissed, setDismissed] = useState<boolean | null>(null)

  useEffect(() => {
    if (!nudge) return
    let stored: string | null = null
    try {
      stored = localStorage.getItem(dismissKey(language, nudge))
    } catch {}
    setDismissed(stored === today())
  }, [language, nudge])

  if (!nudge || fromPractice || dismissed !== false) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(dismissKey(language, nudge), today())
    } catch {}
  }

  return (
    <div className="learn-nudge">
      {nudge === 'practise' ? (
        <>
          <span>You&apos;ve got some practice to do</span>
          <Link className="btn-primary" href={`/learn/${language}/practice`}>Practise now<ArrowRight size={14} aria-hidden="true" /></Link>
        </>
      ) : (
        <span>You&apos;ve got these down. Ready for something new?</span>
      )}
      <button type="button" className="btn-secondary" onClick={dismiss}>Dismiss</button>
    </div>
  )
}
