import type { DesignedPlan, LanguageMemoryData, UnitDetail } from '@/lang-app/memory/types'
import { setPlan, setUnitDetail } from '@/lang-app/memory/progress'
import { findUnit } from './progress'

export interface StoredDesign {
  roadmap: DesignedPlan | null
  units: Record<string, { detail?: UnitDetail }>
}

// Progress lives in the learner's memory, so a stored design only fills in what
// is missing: the plan when there is none, and detail on units that lack it.
// Returns the changed data, or null when nothing changed.
export function applyDesign(data: LanguageMemoryData, design: StoredDesign): LanguageMemoryData | null {
  let next = data
  if (!next.learningPlan && design.roadmap) next = setPlan(next, design.roadmap)
  const plan = next.learningPlan
  if (!plan || (design.roadmap && plan.goal !== design.roadmap.goal)) return next === data ? null : next
  for (const [unitId, unit] of Object.entries(design.units)) {
    if (!unit.detail) continue
    const found = findUnit(next.learningPlan!, unitId)
    if (found && !found.unit.detail) next = setUnitDetail(next, unitId, unit.detail)
  }
  return next === data ? null : next
}
