'use client'

import { useMemo, useEffect, useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AgentView } from '@fluid/ui'
import { languageComponentRegistry } from '@/lang-app/tools/registry'
import { LanguageMemoryStore } from '@/lang-app/memory/store'
import { formatPracticeResult } from '@/lang-app/practice/resultText'
import { LEARN_VERDICT_TOOL } from '@/lang-app/tools/learnVerdict'
import { PracticeVerdictsProvider } from '@/lang-app/tools/components/practiceVerdicts'
import { PlanDesignProvider } from '@/lang-app/tools/components/planDesign'
import { PlanDesignBanner, planCardIds } from './PlanDesignBanner'
import { usePlanDesign } from './usePlanDesign'
import { PracticeVerdict } from './practice/PracticeVerdict'
import { PRACTICE_AREAS_MESSAGE } from '@/lang-app/practice/areas'
import { sendThroughChatInput } from './sendThroughChatInput'
import { LearnNudge } from './LearnNudge'
import type { PracticeNudge } from '@/lang-app/practice/nudge'
import { VocabularyPanel } from './VocabularyPanel'
import type { ExtractItem } from '@/lang-app/practice/compactions'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { uploadLocalMemory } from './uploadLocalMemory'

interface Props {
  language: string
  languageName: string
  initialMessages: unknown[]
  initialMemory: LanguageMemoryData | null
  initialExtractItems?: ExtractItem[]
  practiceHandoff?: { sessionId: string; areaCount: number } | null
  practiceNudge?: PracticeNudge
}

export function LearnClient({ language, languageName, initialMessages, initialMemory, initialExtractItems = [], practiceHandoff = null, practiceNudge = null }: Props) {
  const router = useRouter()
  const [handoff] = useState(practiceHandoff)
  const handoffSent = useRef(false)
  const handoffSessionId = useRef(practiceHandoff?.sessionId ?? null)
  const persistKey = `fluid_conversation_${language}`

  const memoryStore = useMemo(
    () => new LanguageMemoryStore(initialMemory),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language],
  )
  const [, setMemoryVersion] = useState(0)

  // The server writes the learner's memory; this copy is read back after each turn and plan event.
  const refreshMemory = useCallback(async () => {
    const res = await fetch(`/api/learn/memory?language=${encodeURIComponent(language)}`).catch(() => null)
    if (!res?.ok) return
    const data = (await res.json().catch(() => undefined)) as LanguageMemoryData | null | undefined
    if (data === undefined) return
    memoryStore.replace(data)
    setMemoryVersion(v => v + 1)
  }, [language, memoryStore])

  useEffect(() => {
    void uploadLocalMemory(language, initialMemory).then(() => refreshMemory())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language])

  const extractRequested = useRef<string | null>(null)
  const [extractItems, setExtractItems] = useState(initialExtractItems)

  useEffect(() => {
    if (extractRequested.current === language) return
    extractRequested.current = language
    fetch('/api/agent/extract-taught', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language }),
    })
      .then(async r => {
        if (!r.ok) return
        const { items } = await r.json()
        if (Array.isArray(items) && items.length > 0) setExtractItems(prev => [...prev, ...items])
      })
      .catch(() => {})
  }, [language])

  const registry = useMemo(() => ({ ...languageComponentRegistry, [LEARN_VERDICT_TOOL]: PracticeVerdict }), [])

  const flushTime = useCallback(
    (useBeacon = false) => {
      const seconds = memoryStore.pauseStudyTimer()
      if (seconds <= 0) return
      const body = JSON.stringify({ language, seconds })
      if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
        navigator.sendBeacon('/api/agent/track-time', body)
      } else {
        fetch('/api/agent/track-time', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        }).catch(() => {})
      }
    },
    [language, memoryStore],
  )

  useEffect(() => {
    if (!handoff || handoffSent.current) return
    return sendThroughChatInput(PRACTICE_AREAS_MESSAGE, () => {
      handoffSent.current = true
      router.replace(`/learn/${language}`, { scroll: false })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Track active study time for this language session
  useEffect(() => {
    memoryStore.startStudyTimer()

    const handleVisibility = () => {
      if (document.hidden) {
        flushTime(false)
      } else {
        memoryStore.startStudyTimer()
      }
    }

    const handleBeforeUnload = () => {
      flushTime(true)
    }

    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('beforeunload', handleBeforeUnload)

    return () => {
      flushTime(false)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, memoryStore])

  const planDesign = usePlanDesign({
    language,
    store: memoryStore,
    refreshMemory,
    initialMessages,
  })
  const planDesignRef = useRef(planDesign)
  planDesignRef.current = planDesign

  const agentConfig = useMemo(
    () => {
      return {
      endpoint: '/api/agent/message',
      persistKey,
      serverHistory: true,
      initialMessages,
      getRequestParams: () => ({
        language,
        languageName,
        ...(handoffSessionId.current ? { practiceSessionId: handoffSessionId.current } : {}),
      }),
      startTrigger: '__lesson_start__',
      formatResult: formatPracticeResult,
      onToolCall: (toolName: string) => {
        if (toolName === 'set_learning_plan') planDesignRef.current.noteCard()
      },
      onTurnComplete: (newMessages: unknown[]) => {
        if (handoffSent.current) handoffSessionId.current = null
        void refreshMemory()
        let body: string
        try {
          body = JSON.stringify({ newMessages, language, languageName })
        } catch {
          return
        }
        fetch('/api/agent/extract-preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
        })
          .then(async r => {
            if (!r.ok) {
              console.error('Failed to extract preferences: HTTP', r.status)
              return
            }
            await refreshMemory()
          })
          .catch(err => console.error('Failed to extract preferences:', err))
      },
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, languageName, memoryStore, handoff, refreshMemory],
  )

  return (
    <PracticeVerdictsProvider>
      <PlanDesignProvider value={planDesign}>
      <div className="learn-client">
      {handoff && (
        <div className="summary-note">
          <span className="summary-note-label">From practice session: {handoff.areaCount} {handoff.areaCount === 1 ? 'area' : 'areas'}</span>
        </div>
      )}
      <LearnNudge nudge={practiceNudge} language={language} fromPractice={!!handoff} />
      <PlanDesignBanner
        hasCard={planDesign.cardInChat || planCardIds(initialMessages).length > 0}
        status={planDesign.status}
        offer={planDesign.offer}
        onRetry={() => planDesign.retryRoadmap()}
        onStart={() => sendThroughChatInput('Start learning', planDesign.dismissOffer)}
      />
      <AgentView
        agentConfig={agentConfig}
        registry={registry}
        placeholder={`Message your ${languageName} tutor...`}
        toolbarRight={<VocabularyPanel store={memoryStore} language={language} languageName={languageName} extractItems={extractItems} refreshMemory={refreshMemory} />}
      />
      </div>
      </PlanDesignProvider>
    </PracticeVerdictsProvider>
  )
}
