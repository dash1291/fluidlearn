'use client'

import { useMemo, useEffect, useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AgentView } from '@fluid/ui'
import { languageComponentRegistry } from '@/lang-app/tools/registry'
import { LanguageMemoryStore } from '@/lang-app/memory/store'
import { formatPracticeResult } from '@/lang-app/practice/resultText'
import { createVerdictRecorder } from '@/lang-app/memory/verdictRecorder'
import { LEARN_VERDICT_TOOL } from '@/lang-app/tools/learnVerdict'
import { PracticeVerdictsProvider } from '@/lang-app/tools/components/practiceVerdicts'
import { PlanDesignProvider } from '@/lang-app/tools/components/planDesign'
import { applyDesign } from '@/lang-app/plan/applyDesign'
import { PlanDesignBanner } from './PlanDesignBanner'
import { usePlanDesign } from './usePlanDesign'
import { PracticeVerdict } from './practice/PracticeVerdict'
import { createClient } from '@/lib/supabase/client'
import { lsSet } from '@fluid/ui'
import { PRACTICE_AREAS_MESSAGE } from '@/lang-app/practice/areas'
import { sendThroughChatInput } from './sendThroughChatInput'
import { LearnNudge } from './LearnNudge'
import type { PracticeNudge } from '@/lang-app/practice/nudge'
import { VocabularyPanel } from './VocabularyPanel'
import { lessonExampleWords } from '@/lang-app/memory/lessonExamples'
import type { ExtractItem } from '@/lang-app/practice/compactions'
import type { LanguageMemoryData, DesignedPlan, UnitDetail } from '@/lang-app/memory/types'

interface Props {
  language: string
  languageName: string
  initialMessages: unknown[]
  initialMemory: LanguageMemoryData | null
  initialExtractItems?: ExtractItem[]
  practiceHandoff?: { sessionId: string; areaCount: number } | null
  practiceNudge?: PracticeNudge
  authenticated?: boolean
}

export function LearnClient({ language, languageName, initialMessages, initialMemory, initialExtractItems = [], practiceHandoff = null, practiceNudge = null, authenticated = false }: Props) {
  const router = useRouter()
  const [handoff] = useState(practiceHandoff)
  const handoffSent = useRef(false)
  const handoffSessionId = useRef(practiceHandoff?.sessionId ?? null)
  const persistKey = `fluid_conversation_${language}`

  const memoryStore = useMemo(
    () => new LanguageMemoryStore(language, initialMemory ?? undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language],
  )

  const extractRequested = useRef<string | null>(null)
  const [extractItems, setExtractItems] = useState(initialExtractItems)

  useEffect(() => {
    if (!authenticated || extractRequested.current === language) return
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
  }, [authenticated, language])

  const verdictRecorder = useMemo(() => createVerdictRecorder(memoryStore), [memoryStore])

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

  // Anonymous sessions keep history client-side; seed localStorage from any
  // Supabase data on load. Authenticated sessions read history server-side and
  // hydrate the display from initialMessages, so localStorage is unused.
  useEffect(() => {
    if (!authenticated && initialMessages.length > 0) {
      lsSet(persistKey, { piMessages: initialMessages })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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

  // Upsert the full memory blob to Supabase now (not just at session end),
  // so a freshly created/updated plan survives an abrupt tab close.
  const persistMemory = useCallback((): Promise<void> => {
    const data = memoryStore.getData()
    if (!data) return Promise.resolve()
    const supabase = createClient()
    return supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      return supabase.from('language_memory').upsert(
        { user_id: user.id, language, data, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,language' },
      )
    }).then((res) => {
      if (res?.error) console.error('Failed to save language memory:', res.error)
    })
  }, [memoryStore, language])

  const planDesign = usePlanDesign({ language, store: memoryStore, enabled: authenticated, persist: persistMemory })
  const planDesignRef = useRef(planDesign)
  planDesignRef.current = planDesign

  const agentConfig = useMemo(
    () => {
      return {
      endpoint: '/api/agent/message',
      persistKey,
      serverHistory: authenticated,
      initialMessages,
      getRequestParams: () => ({
        language,
        languageName,
        memoryContext: memoryStore.getContext(),
        plan: memoryStore.getPlan(),
        ...(handoffSessionId.current ? { practiceSessionId: handoffSessionId.current } : {}),
      }),
      startTrigger: '__lesson_start__',
      formatResult: formatPracticeResult,
      onToolCall: (toolName: string, input: Record<string, unknown>) => {
        if (toolName === 'set_learning_plan') {
          planDesignRef.current.dismissOffer()
          const milestones = input.milestones as { units?: { id: string }[] }[] | undefined
          const firstUnitId = milestones?.[0]?.units?.[0]?.id
          if (authenticated && firstUnitId) {
            if (applyDesign(memoryStore, { roadmap: input as unknown as DesignedPlan, units: {} })) persistMemory()
            planDesignRef.current.requestUnit(firstUnitId)
          }
        }
        if (toolName === 'show_vocabulary' && Array.isArray(input.words)) {
          memoryStore.recordVocabulary(
            input.words as { word: string; translation: string; pronunciation?: string }[],
          )
          persistMemory()
        }
        if (toolName === 'show_lesson') {
          const examples = lessonExampleWords(input)
          if (examples.length > 0) {
            memoryStore.recordVocabulary(examples)
            persistMemory()
          }
        }
        if (
          toolName === LEARN_VERDICT_TOOL &&
          input.recorded === true &&
          typeof input.correct === 'boolean' &&
          typeof input.cardToolCallId === 'string'
        ) {
          verdictRecorder.verdict({ correct: input.correct, cardToolCallId: input.cardToolCallId })
        }
      },
      onExerciseResult: (
        toolName: string,
        input: Record<string, unknown>,
        result: unknown,
      ) => {

        if (toolName === 'ask_choice') return

        if (toolName === 'set_learning_plan') {
          // The tool call event carries the designed plan; a replay from history
          // carries only the tutor's request and must not overwrite the stored plan.
          if (Array.isArray(input.milestones) && input.milestones.length > 0) {
            if (applyDesign(memoryStore, { roadmap: input as unknown as DesignedPlan, units: {} })) persistMemory()
          }
          return
        }

        if (toolName === 'update_learning_plan') {
          const plan = memoryStore.getPlan()
          const unitId = input.completedUnitId as string | undefined
          const milestoneId = input.completedMilestoneId as string | undefined
          const nextUnitId = input.nextUnitId as string | undefined
          const nextUnitDetail = input.nextUnitDetail as UnitDetail | undefined

          if (unitId) {
            memoryStore.completeUnit(unitId)
          } else if (milestoneId) {
            memoryStore.completeMilestone(milestoneId)
          } else if (plan?.currentUnitId) {
            memoryStore.completeUnit(plan.currentUnitId)
          } else if (plan?.currentMilestoneId) {
            memoryStore.completeMilestone(plan.currentMilestoneId)
          } else {
            return
          }
          if (nextUnitId && nextUnitDetail) memoryStore.setUnitDetail(nextUnitId, nextUnitDetail)
          persistMemory()
          return
        }

        verdictRecorder.answered(toolName, input, result)
      },
      onConversationSave: (fullMessages: unknown[]) => {
        const supabase = createClient()
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (!user) return
          supabase.from('conversation_history').upsert({
            user_id: user.id,
            language,
            messages: fullMessages,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'user_id,language' }).then(({ error }) => {
            if (error) console.error('Failed to save conversation:', error.message)
          })
        })
      },
      onTurnComplete: (newMessages: unknown[]) => {
        if (handoffSent.current) handoffSessionId.current = null
        const existingPreferences = memoryStore.getPreferences()
        let body: string
        try {
          body = JSON.stringify({ newMessages, existingPreferences, languageName })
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
            const { preferences } = await r.json()
            if (preferences) memoryStore.updatePreferences(preferences)
          })
          .catch(err => console.error('Failed to extract preferences:', err))
      },
      onSessionEnd: () => {
        flushTime(false)
        memoryStore.endSession()
        // Persist final memory state to Supabase
        persistMemory()
      },
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, languageName, memoryStore, verdictRecorder, authenticated, handoff, persistMemory],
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
        conversation={initialMessages}
        status={planDesign.status}
        offer={planDesign.offer}
        onRetry={planDesign.retryRoadmap}
        onStart={() => sendThroughChatInput('Start learning', planDesign.dismissOffer)}
      />
      {planDesign.chatReady ? (
        <AgentView
          agentConfig={agentConfig}
          registry={registry}
          placeholder={`Message your ${languageName} tutor...`}
          toolbarRight={<VocabularyPanel store={memoryStore} languageName={languageName} extractItems={extractItems} />}
        />
      ) : planDesign.status === 'none' ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }} role="status" aria-label="Loading">
          <div className="dot-flashing" />
        </div>
      ) : null}
      </div>
      </PlanDesignProvider>
    </PracticeVerdictsProvider>
  )
}
