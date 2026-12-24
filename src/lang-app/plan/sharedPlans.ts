import type { SupabaseClient } from '@supabase/supabase-js'
import type { DesignedPlan, PlanOrigin, UnitDetail } from '@/lang-app/memory/types'
import type { LearnerProfile } from './designer'
import { runRoadmapDesign } from './designRun'
import type { RoadmapDesigner, UnitExpander } from './designRun'
import type { DesignRequest, DesignStore } from './designStore'
import { STALE_AFTER_MS, effectiveStatus } from './designStore'
import { findGoalOption, findLevelOption } from './options'
import { validateRoadmap, validateUnit } from './validatePlan'

export const POLL_EVERY_MS = 3_000
export const WAIT_UP_TO_MS = 270_000

export interface SharedKey {
  language: string
  goalId: string
  levelId: string
}

type SharedStatus = 'designing' | 'ready' | 'failed'

export interface SharedRoadmapRow {
  status: SharedStatus
  startedAt: number
  roadmap: DesignedPlan | null
}

export interface SharedUnitRow {
  status: SharedStatus
  startedAt: number
  detail: UnitDetail | null
}

// A ready row is never changed: claims only take rows that are failed or stale.
export interface SharedPlanStore {
  getRoadmap(key: SharedKey): Promise<SharedRoadmapRow | null>
  claimRoadmap(key: SharedKey, now: number): Promise<boolean>
  saveRoadmap(key: SharedKey, roadmap: DesignedPlan): Promise<void>
  failRoadmap(key: SharedKey): Promise<void>
  getUnit(key: SharedKey, unitId: string): Promise<SharedUnitRow | null>
  claimUnit(key: SharedKey, unitId: string, now: number): Promise<boolean>
  saveUnit(key: SharedKey, unitId: string, detail: UnitDetail): Promise<void>
  failUnit(key: SharedKey, unitId: string): Promise<void>
}

export type SharedProfile = Pick<LearnerProfile, 'goal' | 'isDefault' | 'level' | 'brief' | 'learnerContext'>

// Built only from the options file: a shared plan is received by other learners,
// so no learner's notes or memory context may enter it.
export function sharedProfile(origin: { goalId: unknown; levelId: unknown }): SharedProfile | null {
  const goal = findGoalOption(origin.goalId)
  const level = findLevelOption(origin.levelId)
  if (!goal || !level) return null
  return { goal: goal.goalText, isDefault: goal.isDefault === true, level: level.levelText, brief: {}, learnerContext: null }
}

interface Clock {
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  pollEveryMs?: number
  waitUpToMs?: number
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

async function fillShared<T>(
  clock: Clock,
  read: () => Promise<T | null>,
  claim: (now: number) => Promise<boolean>,
  run: () => Promise<T>,
  what: string,
): Promise<T> {
  const now = clock.now ?? Date.now
  const sleep = clock.sleep ?? defaultSleep
  const deadline = now() + (clock.waitUpToMs ?? WAIT_UP_TO_MS)
  for (;;) {
    const existing = await read()
    if (existing) return existing
    if (await claim(now())) return run()
    if (now() >= deadline) throw new Error(`Timed out waiting for the shared ${what}.`)
    await sleep(clock.pollEveryMs ?? POLL_EVERY_MS)
  }
}

export async function ensureRoadmap(
  deps: { store: SharedPlanStore; design: RoadmapDesigner } & Clock,
  key: SharedKey,
  languageName: string,
): Promise<DesignedPlan> {
  const profile = sharedProfile(key)
  if (!profile) throw new Error('Unknown goal or level option.')
  return fillShared(
    deps,
    async () => {
      const row = await deps.store.getRoadmap(key)
      return row?.status === 'ready' && row.roadmap ? row.roadmap : null
    },
    now => deps.store.claimRoadmap(key, now),
    async () => {
      try {
        const designed = await deps.design({ language: key.language, languageName, ...profile })
        const checked = validateRoadmap(designed, profile, designed.designedBy)
        if (!checked.ok) throw new Error(`The designed roadmap is not valid: ${checked.errors.join('; ')}`)
        await deps.store.saveRoadmap(key, checked.value)
        return checked.value
      } catch (err) {
        await deps.store.failRoadmap(key)
        throw err
      }
    },
    'roadmap',
  )
}

export async function runSharedRoadmapDesign(
  deps: { design: DesignStore; shared: SharedPlanStore; roadmap: RoadmapDesigner } & Clock,
  who: { userId: string; language: string; languageName: string },
  origin: PlanOrigin,
): Promise<DesignedPlan | null> {
  const profile = sharedProfile(origin)
  if (!profile) return null
  return runRoadmapDesign(
    {
      store: deps.design,
      design: async () => ({
        ...(await ensureRoadmap({ ...deps, store: deps.shared, design: deps.roadmap }, { language: who.language, ...origin }, who.languageName)),
        origin,
      }),
    },
    who,
    { ...profile, origin },
  )
}

// The one place that picks the path for a roadmap request: shared only when both
// option ids are valid, the request carries no brief field and the shared store
// exists. Anything else is designed for this learner alone, from the option's
// texts when the ids are valid and from the learner's own text otherwise.
export function designRoadmapRequest(
  deps: { design: DesignStore; shared: SharedPlanStore | null; roadmap: RoadmapDesigner },
  who: { userId: string; language: string; languageName: string },
  request: DesignRequest,
): Promise<DesignedPlan | null> {
  const { origin: asked, ...own } = request
  const options = asked ? sharedProfile(asked) : null
  if (asked && options && deps.shared && Object.keys(request.brief).length === 0) {
    return runSharedRoadmapDesign({ design: deps.design, shared: deps.shared, roadmap: deps.roadmap }, who, asked)
  }
  const stored: DesignRequest = options
    ? { ...own, goal: options.goal, level: options.level, isDefault: options.isDefault, origin: asked }
    : own
  return runRoadmapDesign({ store: deps.design, design: deps.roadmap }, who, stored)
}

export async function ensureUnit(
  deps: { store: SharedPlanStore; expand: UnitExpander } & Clock,
  key: SharedKey,
  unitId: string,
  languageName: string,
): Promise<UnitDetail> {
  const profile = sharedProfile(key)
  if (!profile) throw new Error('Unknown goal or level option.')
  const roadmapRow = await deps.store.getRoadmap(key)
  const shared = roadmapRow?.status === 'ready' ? roadmapRow.roadmap : null
  if (!shared) throw new Error('No shared roadmap to design the unit from.')
  if (!shared.milestones.some(m => m.units.some(u => u.id === unitId))) throw new Error('Unknown unit.')
  return fillShared(
    deps,
    async () => {
      const row = await deps.store.getUnit(key, unitId)
      return row?.status === 'ready' && row.detail ? row.detail : null
    },
    now => deps.store.claimUnit(key, unitId, now),
    async () => {
      try {
        const detail = await deps.expand(
          { language: key.language, languageName, ...profile },
          {
            pronunciationRules: shared.pronunciationRules,
            milestones: shared.milestones.map(m => ({
              ...m,
              status: 'pending' as const,
              units: m.units.map(u => ({ ...u, status: 'pending' as const })),
            })),
          },
          unitId,
        )
        const checked = validateUnit(detail, shared, unitId)
        if (!checked.ok) throw new Error(`The designed unit is not valid: ${checked.errors.join('; ')}`)
        await deps.store.saveUnit(key, unitId, checked.value)
        return checked.value
      } catch (err) {
        await deps.store.failUnit(key, unitId)
        throw err
      }
    },
    'unit',
  )
}

export const originOf = (key: SharedKey): PlanOrigin => ({ goalId: key.goalId, levelId: key.levelId })

const copy = <T>(value: T): T => structuredClone(value)

export function createMemorySharedPlanStore(): SharedPlanStore & {
  roadmaps: Map<string, SharedRoadmapRow>
  units: Map<string, SharedUnitRow>
} {
  const roadmaps = new Map<string, SharedRoadmapRow>()
  const units = new Map<string, SharedUnitRow>()
  const k = (key: SharedKey) => `${key.language}|${key.goalId}|${key.levelId}`
  const uk = (key: SharedKey, unitId: string) => `${k(key)}|${unitId}`
  const claimable = (row: { status: SharedStatus; startedAt: number } | undefined, now: number) =>
    !row || effectiveStatus(row, now) === 'failed'
  return {
    roadmaps,
    units,
    async getRoadmap(key) {
      const row = roadmaps.get(k(key))
      return row ? copy(row) : null
    },
    async claimRoadmap(key, now) {
      if (!claimable(roadmaps.get(k(key)), now)) return false
      roadmaps.set(k(key), { status: 'designing', startedAt: now, roadmap: null })
      return true
    },
    async saveRoadmap(key, roadmap) {
      const row = roadmaps.get(k(key))
      if (row && row.status === 'designing') roadmaps.set(k(key), { ...row, status: 'ready', roadmap: copy(roadmap) })
    },
    async failRoadmap(key) {
      const row = roadmaps.get(k(key))
      if (row && row.status === 'designing') roadmaps.set(k(key), { ...row, status: 'failed' })
    },
    async getUnit(key, unitId) {
      const row = units.get(uk(key, unitId))
      return row ? copy(row) : null
    },
    async claimUnit(key, unitId, now) {
      if (!claimable(units.get(uk(key, unitId)), now)) return false
      units.set(uk(key, unitId), { status: 'designing', startedAt: now, detail: null })
      return true
    },
    async saveUnit(key, unitId, detail) {
      const row = units.get(uk(key, unitId))
      if (row && row.status === 'designing') units.set(uk(key, unitId), { ...row, status: 'ready', detail: copy(detail) })
    },
    async failUnit(key, unitId) {
      const row = units.get(uk(key, unitId))
      if (row && row.status === 'designing') units.set(uk(key, unitId), { ...row, status: 'failed' })
    },
  }
}

interface RoadmapDb {
  status: SharedStatus
  claimed_at: string
  roadmap: DesignedPlan | null
}

interface UnitDb {
  status: SharedStatus
  claimed_at: string
  detail: UnitDetail | null
}

const iso = (ms: number) => new Date(ms).toISOString()

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

export function createSupabaseSharedPlanStore(supabase: SupabaseClient): SharedPlanStore {
  const planWhere = (key: SharedKey) => ({ language: key.language, goal_id: key.goalId, level_id: key.levelId })
  const unitWhere = (key: SharedKey, unitId: string) => ({ ...planWhere(key), unit_id: unitId })
  const reclaimable = (now: number) =>
    `status.eq.failed,and(status.eq.designing,claimed_at.lt.${iso(now - STALE_AFTER_MS)})`

  return {
    async getRoadmap(key) {
      const { data, error } = await supabase
        .from('shared_plans')
        .select('status, claimed_at, roadmap')
        .match(planWhere(key))
        .maybeSingle()
      check(error)
      const row = data as RoadmapDb | null
      return row ? { status: row.status, startedAt: Date.parse(row.claimed_at), roadmap: row.roadmap } : null
    },

    async claimRoadmap(key, now) {
      const inserted = await supabase
        .from('shared_plans')
        .upsert(
          { ...planWhere(key), status: 'designing', claimed_at: iso(now) },
          { onConflict: 'language,goal_id,level_id', ignoreDuplicates: true },
        )
        .select('goal_id')
      check(inserted.error)
      if (inserted.data && inserted.data.length > 0) return true

      const reclaimed = await supabase
        .from('shared_plans')
        .update({ status: 'designing', claimed_at: iso(now) })
        .match(planWhere(key))
        .or(reclaimable(now))
        .select('goal_id')
      check(reclaimed.error)
      return (reclaimed.data?.length ?? 0) === 1
    },

    async saveRoadmap(key, roadmap) {
      const { error } = await supabase
        .from('shared_plans')
        .update({ status: 'ready', roadmap, designed_by: roadmap.designedBy })
        .match(planWhere(key))
        .eq('status', 'designing')
      check(error)
    },

    async failRoadmap(key) {
      const { error } = await supabase
        .from('shared_plans')
        .update({ status: 'failed' })
        .match(planWhere(key))
        .eq('status', 'designing')
      check(error)
    },

    async getUnit(key, unitId) {
      const { data, error } = await supabase
        .from('shared_plan_units')
        .select('status, claimed_at, detail')
        .match(unitWhere(key, unitId))
        .maybeSingle()
      check(error)
      const row = data as UnitDb | null
      return row ? { status: row.status, startedAt: Date.parse(row.claimed_at), detail: row.detail } : null
    },

    async claimUnit(key, unitId, now) {
      const inserted = await supabase
        .from('shared_plan_units')
        .upsert(
          { ...unitWhere(key, unitId), status: 'designing', claimed_at: iso(now) },
          { onConflict: 'language,goal_id,level_id,unit_id', ignoreDuplicates: true },
        )
        .select('unit_id')
      check(inserted.error)
      if (inserted.data && inserted.data.length > 0) return true

      const reclaimed = await supabase
        .from('shared_plan_units')
        .update({ status: 'designing', claimed_at: iso(now) })
        .match(unitWhere(key, unitId))
        .or(reclaimable(now))
        .select('unit_id')
      check(reclaimed.error)
      return (reclaimed.data?.length ?? 0) === 1
    },

    async saveUnit(key, unitId, detail) {
      const { error } = await supabase
        .from('shared_plan_units')
        .update({ status: 'ready', detail })
        .match(unitWhere(key, unitId))
        .eq('status', 'designing')
      check(error)
    },

    async failUnit(key, unitId) {
      const { error } = await supabase
        .from('shared_plan_units')
        .update({ status: 'failed' })
        .match(unitWhere(key, unitId))
        .eq('status', 'designing')
      check(error)
    },
  }
}
