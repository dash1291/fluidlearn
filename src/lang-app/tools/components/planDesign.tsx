'use client'

import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import type { UnitStatus } from '@/lang-app/plan/designStore'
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

export interface PlanDesignActions {
  storedPlan: () => StoredPlanView | null
  unitPrep: (unitId: string) => UnitPrep
  requestUnit: (unitId: string) => void
  retryRoadmap: () => void
}

// Outside a provider (signed-out sessions design inline) nothing waits.
export const PlanDesignContext = createContext<PlanDesignActions>({
  storedPlan: () => null,
  unitPrep: () => 'ready',
  requestUnit: () => {},
  retryRoadmap: () => {},
})

export function PlanDesignProvider({ value, children }: { value: PlanDesignActions; children: ReactNode }) {
  return <PlanDesignContext.Provider value={value}>{children}</PlanDesignContext.Provider>
}

export function usePlanDesignActions() {
  return useContext(PlanDesignContext)
}
