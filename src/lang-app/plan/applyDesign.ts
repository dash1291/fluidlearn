import type { DesignedPlan, LearningPlan, UnitDetail } from '@/lang-app/memory/types'
import { findUnit } from './progress'

export interface StoredDesign {
  roadmap: DesignedPlan | null
  units: Record<string, { detail?: UnitDetail }>
}

interface PlanHolder {
  getPlan(): LearningPlan | null
  setPlan(designed: DesignedPlan): void
  setUnitDetail(unitId: string, detail: UnitDetail): void
}

// Progress lives in the browser's memory, so a stored design only fills in what
// is missing: the plan when there is none, and detail on units that lack it.
export function applyDesign(store: PlanHolder, design: StoredDesign): boolean {
  let changed = false
  if (!store.getPlan() && design.roadmap) {
    store.setPlan(design.roadmap)
    changed = true
  }
  const plan = store.getPlan()
  if (!plan || (design.roadmap && plan.goal !== design.roadmap.goal)) return changed
  for (const [unitId, unit] of Object.entries(design.units)) {
    if (!unit.detail) continue
    const found = findUnit(plan, unitId)
    if (found && !found.unit.detail) {
      store.setUnitDetail(unitId, unit.detail)
      changed = true
    }
  }
  return changed
}
