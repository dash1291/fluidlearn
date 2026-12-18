'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export interface CardVerdict {
  correct: boolean
  correctForm: string
  correction?: string
}

interface PracticeVerdicts {
  verdicts: Record<string, CardVerdict>
  publish: (cardToolCallId: string, verdict: CardVerdict) => void
}

export const PracticeVerdictsContext = createContext<PracticeVerdicts>({ verdicts: {}, publish: () => {} })

export function PracticeVerdictsProvider({ children }: { children: ReactNode }) {
  const [verdicts, setVerdicts] = useState<Record<string, CardVerdict>>({})
  const publish = useCallback((id: string, verdict: CardVerdict) => {
    setVerdicts((current) => {
      const had = current[id]
      if (had && had.correct === verdict.correct && had.correctForm === verdict.correctForm && had.correction === verdict.correction) {
        return current
      }
      return { ...current, [id]: verdict }
    })
  }, [])
  const value = useMemo(() => ({ verdicts, publish }), [verdicts, publish])
  return <PracticeVerdictsContext.Provider value={value}>{children}</PracticeVerdictsContext.Provider>
}

export function useCardVerdict(toolCallId: string | undefined): CardVerdict | undefined {
  const { verdicts } = useContext(PracticeVerdictsContext)
  return toolCallId ? verdicts[toolCallId] : undefined
}

export function usePublishVerdict() {
  return useContext(PracticeVerdictsContext).publish
}
