import type { DesignedPlan, LearningPlan, UnitDetail } from '@/lang-app/memory/types'
import type { LearnerProfile } from './designer'
import { effectiveStatus } from './designStore'
import type { DesignRequest, DesignStore, PlanDesignRow, PlanDesignUnitRow, RoadmapStatus, UnitStatus } from './designStore'

export type RoadmapDesigner = (profile: LearnerProfile) => Promise<DesignedPlan>
export type UnitExpander = (
  profile: LearnerProfile,
  plan: Pick<LearningPlan, 'milestones' | 'pronunciationRules'>,
  unitId: string,
) => Promise<UnitDetail>

interface Who {
  userId: string
  language: string
  languageName: string
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

// Marks the design row as designing, runs the designer, and records the
// outcome under the same attempt id so an older invocation cannot overwrite a
// newer one. Returns null when the designer failed.
export async function runRoadmapDesign(
  deps: { store: DesignStore; design: RoadmapDesigner; now?: () => number },
  who: Who,
  request: DesignRequest,
): Promise<DesignedPlan | null> {
  const now = deps.now ?? Date.now
  const attemptId = crypto.randomUUID()
  await deps.store.startRoadmap(who.userId, who.language, attemptId, request, now())
  try {
    const roadmap = await deps.design({ language: who.language, languageName: who.languageName, ...request })
    await deps.store.saveRoadmap(who.userId, who.language, attemptId, roadmap, now())
    return roadmap
  } catch (err) {
    console.error('Roadmap design failed:', messageOf(err))
    await deps.store.failRoadmap(who.userId, who.language, attemptId, messageOf(err), now())
    return null
  }
}

export type UnitOutcome =
  | { status: 'ready'; detail: UnitDetail }
  | { status: 'designing' }
  | { status: 'failed' }

// The plan a client sends for a plan that was stored before the server kept
// designs.
export type ClientPlan = Pick<LearningPlan, 'goal' | 'isDefault' | 'level' | 'brief' | 'pronunciationRules' | 'milestones'>

export async function runUnitDesign(
  deps: { store: DesignStore; expand: UnitExpander; now?: () => number },
  who: Who,
  unitId: string,
  clientPlan: ClientPlan | null,
): Promise<UnitOutcome> {
  const now = deps.now ?? Date.now
  const existing = await deps.store.getUnit(who.userId, who.language, unitId)
  if (existing?.status === 'ready' && existing.detail) return { status: 'ready', detail: existing.detail }

  if (!(await deps.store.claimUnit(who.userId, who.language, unitId, now()))) return { status: 'designing' }

  try {
    const design = await deps.store.getDesign(who.userId, who.language)
    const roadmap = design?.roadmap ?? clientPlan
    if (!roadmap || !Array.isArray(roadmap.milestones)) throw new Error('No roadmap to design the unit from.')
    const profile: LearnerProfile = design
      ? { language: who.language, languageName: who.languageName, ...design.request }
      : {
          language: who.language,
          languageName: who.languageName,
          goal: clientPlan!.goal,
          isDefault: clientPlan!.isDefault,
          level: clientPlan!.level ?? 'unknown',
          brief: clientPlan!.brief ?? {},
          learnerContext: null,
        }
    const detail = await deps.expand(
      profile,
      {
        pronunciationRules: roadmap.pronunciationRules,
        milestones: roadmap.milestones.map(m => ({
          ...m,
          status: 'pending' as const,
          units: m.units?.map(u => ({ ...u, status: 'pending' as const })),
        })),
      },
      unitId,
    )
    await deps.store.saveUnit(who.userId, who.language, unitId, detail)
    return { status: 'ready', detail }
  } catch (err) {
    console.error('Unit design failed:', messageOf(err))
    await deps.store.failUnit(who.userId, who.language, unitId)
    return { status: 'failed' }
  }
}

export interface PlanDesignState {
  status: 'none' | RoadmapStatus
  roadmap: DesignedPlan | null
  units: Record<string, { status: UnitStatus; detail?: UnitDetail }>
}

export function planDesignState(design: PlanDesignRow | null, units: PlanDesignUnitRow[], now: number): PlanDesignState {
  return {
    status: design ? effectiveStatus(design, now) : 'none',
    roadmap: design?.roadmap ?? null,
    units: Object.fromEntries(
      units.map(u => {
        const status = effectiveStatus(u, now)
        return [u.unitId, status === 'ready' && u.detail ? { status, detail: u.detail } : { status }]
      }),
    ),
  }
}
