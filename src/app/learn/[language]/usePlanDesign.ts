'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { planCardIds } from './PlanDesignBanner'
import { findUnit } from '@/lang-app/plan/progress'
import type { PlanDesignState } from '@/lang-app/plan/designRun'
import { unitPrep } from '@/lang-app/tools/components/planDesign'
import type { PlanDesignActions, PlanRequestInput } from '@/lang-app/tools/components/planDesign'
import type { LanguageMemoryStore } from '@/lang-app/memory/store'
import type { DesignedPlan } from '@/lang-app/memory/types'

const POLL_MS = 5000

interface Options {
  language: string
  store: LanguageMemoryStore
  refreshMemory: () => Promise<void>
  initialMessages?: unknown[]
}

export interface PlanDesign extends PlanDesignActions {
  status: PlanDesignState['status']
  offer: DesignedPlan | null
  dismissOffer: () => void
  noteCard: () => void
  cardInChat: boolean
}

export function usePlanDesign({ language, store, refreshMemory, initialMessages = [] }: Options): PlanDesign {
  const [state, setState] = useState<PlanDesignState | null>(null)
  const [offer, setOffer] = useState<DesignedPlan | null>(null)
  const [requests, setRequests] = useState(0)
  const [failedUnits, setFailedUnits] = useState<string[]>([])
  const requested = useRef(new Set<string>())
  const autoRequested = useRef(new Set<string>())
  const cardShown = useRef(false)
  const [cardInChat, setCardInChat] = useState(false)
  const roadmapStarted = useRef(false)
  const startFailed = useRef(false)
  const [loadFailed, setLoadFailed] = useState(false)
  const savedCardIds = useMemo(() => planCardIds(initialMessages), [initialMessages])

  const hasDetail = useCallback(
    (unitId: string) => {
      const plan = store.getPlan()
      return !!plan && !!findUnit(plan, unitId)?.unit.detail
    },
    [store],
  )

  const load = useCallback(async (): Promise<PlanDesignState | null> => {
    const res = await fetch(`/api/plan?language=${encodeURIComponent(language)}`).catch(() => null)
    if (!res?.ok) {
      setLoadFailed(true)
      return null
    }
    setLoadFailed(false)
    let next = (await res.json()) as PlanDesignState
    if (startFailed.current) {
      if (next.status === 'none') next = { ...next, status: 'failed' }
      else startFailed.current = false
    }
    const hadPlan = !!store.getPlan()
    // GET /api/plan has just written the stored design into the learner's row.
    await refreshMemory()
    if (!hadPlan && store.getPlan() && next.roadmap && !cardShown.current) setOffer(next.roadmap)
    setState(next)
    return next
  }, [language, store, refreshMemory])

  const requestUnit = useCallback(
    (unitId: string) => {
      if (requested.current.has(unitId)) return
      requested.current.add(unitId)
      setRequests(n => n + 1)
      setFailedUnits(ids => ids.filter(id => id !== unitId))
      fetch('/api/plan/unit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, unitId }),
      })
        .then(res => res.ok)
        .catch(() => false)
        .then(ok => {
          if (!ok) setFailedUnits(ids => [...ids, unitId])
          return load()
        })
        .finally(() => {
          requested.current.delete(unitId)
          setRequests(n => n - 1)
        })
    },
    [language, load],
  )

  const refresh = useCallback(async () => {
    const next = await load()
    const first = next?.roadmap?.milestones[0]?.units[0]?.id
    if (!next || next.status !== 'roadmap' || !first || hasDetail(first) || autoRequested.current.has(first)) return
    const unit = next.units[first]
    if (!unit || unit.status === 'failed') {
      autoRequested.current.add(first)
      requestUnit(first)
    }
  }, [load, hasDetail, requestUnit])

  const postRoadmap = useCallback(
    (request: PlanRequestInput | null) => {
      setState(current => ({ roadmap: null, units: {}, ...current, status: 'designing' }))
      setRequests(n => n + 1)
      fetch('/api/plan/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, ...(request ? { request } : {}) }),
      })
        .then(res => res.ok)
        .catch(() => false)
        .then(ok => {
          if (ok || !request) return refresh()
          startFailed.current = true
          setState(current => ({ roadmap: null, units: {}, ...current, status: 'failed' }))
        })
        .finally(() => setRequests(n => n - 1))
    },
    [language, refresh],
  )

  const retryRoadmap = useCallback(
    (request?: PlanRequestInput) => {
      if (startFailed.current && request) {
        startFailed.current = false
        postRoadmap(request)
        return
      }
      postRoadmap(null)
    },
    [postRoadmap],
  )

  const startRoadmap = useCallback(
    (request: PlanRequestInput) => {
      if (roadmapStarted.current) return
      roadmapStarted.current = true
      postRoadmap(request)
    },
    [postRoadmap],
  )

  const isLatestPlanCard = useCallback(
    (toolCallId?: string) => !toolCallId || !savedCardIds.includes(toolCallId) || savedCardIds[savedCardIds.length - 1] === toolCallId,
    [savedCardIds],
  )

  useEffect(() => {
    void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const designing =
    requests > 0 || state?.status === 'designing' || Object.values(state?.units ?? {}).some(u => u.status === 'designing')
  useEffect(() => {
    if (!designing) return
    const id = setInterval(() => void refresh(), POLL_MS)
    return () => clearInterval(id)
  }, [designing, refresh])

  const dismissOffer = useCallback(() => {
    cardShown.current = true
    setOffer(null)
  }, [])

  const noteCard = useCallback(() => {
    cardShown.current = true
    setOffer(null)
    setCardInChat(true)
  }, [])

  return {
    status: state?.status ?? 'none',
    roadmapState: state ? state.status : loadFailed ? 'error' : 'unknown',
    isLatestPlanCard,
    startRoadmap,
    offer,
    dismissOffer,
    noteCard,
    cardInChat,
    storedPlan: () => {
      const plan = store.getPlan()
      return plan ? { goal: plan.goal, level: plan.level, milestones: plan.milestones.map(m => ({ ...m, description: m.description ?? '', units: m.units ?? [] })) } : null
    },
    unitPrep: (unitId: string) =>
      unitPrep(hasDetail(unitId), failedUnits.includes(unitId) ? 'failed' : state?.units[unitId]?.status),
    requestUnit,
    retryRoadmap,
    reloadPlan: () => void refresh(),
  }
}
