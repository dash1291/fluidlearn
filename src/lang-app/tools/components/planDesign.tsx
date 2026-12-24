'use client'

import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { DesignRequest, UnitStatus } from '@/lang-app/plan/designStore'
import type { DesignedMilestone } from '@/lang-app/memory/types'

export type UnitPrep = 'ready' | 'preparing' | 'failed'

export function unitPrep(hasDetail: boolean, serverStatus: UnitStatus | undefined): UnitPrep {
  if (hasDetail) return 'ready'
  return serverStatus === 'failed' ? 'failed' : 'preparing'
}

export interface StoredPlanView {
  goal: string
  level?: string
  milestones: DesignedMilestone[]
}

export type RoadmapState = 'unknown' | 'none' | 'designing' | 'roadmap' | 'failed' | 'error'

export type PlanRequestInput = Pick<DesignRequest, 'goal' | 'isDefault' | 'level' | 'brief'> & {
  goalOptionId?: string
  levelOptionId?: string
}

export interface PlanDesignActions {
  roadmapState: RoadmapState
  isLatestPlanCard: (toolCallId?: string) => boolean
  startRoadmap: (request: PlanRequestInput) => void
  storedPlan: () => StoredPlanView | null
  unitPrep: (unitId: string) => UnitPrep
  requestUnit: (unitId: string) => void
  retryRoadmap: (request?: PlanRequestInput) => void
  reloadPlan: () => void
}

// Outside a provider (signed-out sessions design inline) nothing waits.
export const PlanDesignContext = createContext<PlanDesignActions>({
  roadmapState: 'unknown',
  isLatestPlanCard: () => false,
  startRoadmap: () => {},
  storedPlan: () => null,
  unitPrep: () => 'ready',
  requestUnit: () => {},
  retryRoadmap: () => {},
  reloadPlan: () => {},
})

export function PlanDesignProvider({ value, children }: { value: PlanDesignActions; children: ReactNode }) {
  return <PlanDesignContext.Provider value={value}>{children}</PlanDesignContext.Provider>
}

export function usePlanDesignActions() {
  return useContext(PlanDesignContext)
}
