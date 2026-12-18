'use client'

import { useMemo, useState } from 'react'
import { AgentView } from '@fluid/ui'
import { languageComponentRegistry } from '@/lang-app/tools/registry'
import { LanguageProvider } from '@/lang-app/grading/LanguageContext'
import { LanguageMemoryStore } from '@/lang-app/memory/store'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { PRACTICE_START_TRIGGER } from '@/lang-app/practice/prompt'
import { formatPracticeResult } from '@/lang-app/practice/resultText'
import { PRACTICE_RECORD_TOOL } from '@/lang-app/practice/verdict'
import { PracticeVerdictsProvider } from '@/lang-app/tools/components/practiceVerdicts'
import type { PracticeProgress } from '@/lang-app/practice/progress'
import { PRACTICE_SUMMARY_TOOL } from '@/lang-app/practice/summary'
import { PracticeVerdict } from './PracticeVerdict'
import { PracticeScoreCard, PracticeSessionContext } from './PracticeScoreCard'

interface Props {
  language: string
  languageName: string
  sessionId: string
  initialSize: number
  initialMessages: unknown[]
  initialAnswered: number
  initialMemory: LanguageMemoryData | null
  learnSummary: string | null
  material: string
}

const registry = {
  ...languageComponentRegistry,
  [PRACTICE_RECORD_TOOL]: PracticeVerdict,
  [PRACTICE_SUMMARY_TOOL]: PracticeScoreCard,
}

export function PracticeClient({
  language,
  languageName,
  sessionId,
  initialSize,
  initialMessages,
  initialAnswered,
  initialMemory,
  learnSummary,
  material,
}: Props) {
  const memoryStore = useMemo(
    () => new LanguageMemoryStore(language, initialMemory ?? undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  const [starting, setStarting] = useState(false)
  const [progress, setProgress] = useState<PracticeProgress>({ answered: initialAnswered, size: initialSize })

  function refreshProgress() {
    fetch(`/api/practice/progress?sessionId=${encodeURIComponent(sessionId)}`)
      .then((res) => (res.ok ? (res.json() as Promise<PracticeProgress>) : null))
      .then((next) => {
        if (next) setProgress((current) => (next.answered >= current.answered && next.size >= current.size ? next : current))
      })
      .catch(() => {})
  }

  function startOver() {
    setStarting(true)
    fetch('/api/practice/abandon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((res) => {
        if (res.ok) window.location.reload()
        else throw new Error(`abandon failed: ${res.status}`)
      })
      .catch((err) => {
        console.error(err)
        setStarting(false)
      })
  }

  const agentConfig = useMemo(
    () => ({
      endpoint: '/api/practice/message',
      serverHistory: true,
      initialMessages,
      getRequestParams: () => ({
        language,
        languageName,
        sessionId,
        userPreferences: memoryStore.getPreferences(),
        learnSummary,
        material,
      }),
      startTrigger: PRACTICE_START_TRIGGER,
      formatResult: formatPracticeResult,
      onToolCall: refreshProgress,
      onTurnComplete: refreshProgress,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const finished = progress.size > 0 && progress.answered >= progress.size
  const percent = progress.size > 0 ? Math.round((100 * progress.answered) / progress.size) : 0

  return (
    <PracticeSessionContext.Provider value={sessionId}>
      <LanguageProvider value={language}>
          <PracticeVerdictsProvider>
          <div className="practice-page">
            <div className="progress">
              <div
                className="progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={progress.size}
                aria-valuenow={progress.answered}
                aria-label="Practice progress"
              >
                <div className="progress-fill" style={{ width: `${percent}%` }} />
              </div>
              {progress.size > 0 && <span className="progress-text">{progress.answered} of {progress.size}</span>}
              {!finished && (
                <button type="button" className="progress-action" disabled={starting} onClick={startOver}>
                  Start over
                </button>
              )}
            </div>
            <AgentView
              agentConfig={agentConfig}
              registry={registry}
              placeholder={`Message your ${languageName} tutor...`}
            />
          </div>
          </PracticeVerdictsProvider>
      </LanguageProvider>
    </PracticeSessionContext.Provider>
  )
}
