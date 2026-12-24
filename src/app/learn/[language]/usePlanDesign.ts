'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { planCardIds } from './PlanDesignBanner'
import { applyDesign } from '@/lang-app/plan/applyDesign'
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
  enabled: boolean
  persist: () => void
  initialMessages?: unknown[]
  getMemoryContext?: () => string | null
}

export interface PlanDesign extends PlanDesignActions {
  status: PlanDesignState['status']
  offer: DesignedPlan | null
  dismissOffer: () => void
  noteCard: () => void
  cardInChat: boolean
}

export function usePlanDesign({ language, store, enabled, persist, initialMessages = [], getMemoryContext = () => null }: Options): PlanDesign {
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
    if (applyDesign(store, next)) persist()
    if (!hadPlan && store.getPlan() && next.roadmap && !cardShown.current) setOffer(next.roadmap)
    setState(next)
    return next
  }, [language, store, persist])

  const requestUnit = useCallback(
    (unitId: string) => {
      if (!enabled || requested.current.has(unitId)) return
      requested.current.add(unitId)
      setRequests(n => n + 1)
      setFailedUnits(ids => ids.filter(id => id !== unitId))
      fetch('/api/plan/unit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, unitId, plan: store.getPlan() }),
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
    [enabled, language, store, load],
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
        body: JSON.stringify({ language, ...(request ? { request: { ...request, learnerContext: getMemoryContext() } } : {}) }),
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
    [language, refresh, getMemoryContext],
  )

  const retryRoadmap = useCallback(
    (request?: PlanRequestInput) => {
      if (!enabled) return
      if (startFailed.current && request) {
        startFailed.current = false
        postRoadmap(request)
        return
      }
      postRoadmap(null)
    },
    [enabled, postRoadmap],
  )

  const startRoadmap = useCallback(
    (request: PlanRequestInput) => {
      if (!enabled || roadmapStarted.current) return
      roadmapStarted.current = true
      postRoadmap(request)
    },
    [enabled, postRoadmap],
  )

  const isLatestPlanCard = useCallback(
    (toolCallId?: string) => !toolCallId || !savedCardIds.includes(toolCallId) || savedCardIds[savedCardIds.length - 1] === toolCallId,
    [savedCardIds],
  )

  useEffect(() => {
    if (!enabled) return
    void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [enabled, refresh])

  const designing =
    requests > 0 || state?.status === 'designing' || Object.values(state?.units ?? {}).some(u => u.status === 'designing')
  useEffect(() => {
    if (!enabled || !designing) return
    const id = setInterval(() => void refresh(), POLL_MS)
    return () => clearInterval(id)
  }, [enabled, designing, refresh])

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
    roadmapState: !enabled ? 'unknown' : state ? state.status : loadFailed ? 'error' : 'unknown',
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
      enabled ? unitPrep(hasDetail(unitId), failedUnits.includes(unitId) ? 'failed' : state?.units[unitId]?.status) : 'ready',
    requestUnit,
    retryRoadmap,
    reloadPlan: () => void refresh(),
  }
}
