import type { SupabaseClient } from '@supabase/supabase-js'
import type { DesignedPlan, PlanOrigin, UnitDetail } from '@/lang-app/memory/types'
import type { LearnerProfile } from './designer'

export const STALE_AFTER_MS = 6 * 60 * 1000

export type RoadmapStatus = 'designing' | 'roadmap' | 'failed'
export type UnitStatus = 'designing' | 'ready' | 'failed'

export type DesignRequest = Pick<LearnerProfile, 'goal' | 'isDefault' | 'level' | 'brief' | 'learnerContext'> & { origin?: PlanOrigin }

export interface PlanDesignRow {
  attemptId: string
  status: RoadmapStatus
  request: DesignRequest
  roadmap: DesignedPlan | null
  error: string | null
  startedAt: number
}

export interface PlanDesignUnitRow {
  unitId: string
  status: UnitStatus
  detail: UnitDetail | null
  startedAt: number
}

// An invocation that was killed leaves its row at 'designing'; reading it as
// failed lets the learner retry instead of waiting on it.
export function effectiveStatus<S extends string>(row: { status: S; startedAt: number }, now: number): S | 'failed' {
  return row.status === 'designing' && now - row.startedAt > STALE_AFTER_MS ? 'failed' : row.status
}

export interface DesignStore {
  getDesign(userId: string, language: string): Promise<PlanDesignRow | null>
  startRoadmap(userId: string, language: string, attemptId: string, request: DesignRequest, now: number): Promise<void>
  saveRoadmap(userId: string, language: string, attemptId: string, roadmap: DesignedPlan, now: number): Promise<void>
  failRoadmap(userId: string, language: string, attemptId: string, error: string, now: number): Promise<void>
  listUnits(userId: string, language: string): Promise<PlanDesignUnitRow[]>
  getUnit(userId: string, language: string, unitId: string): Promise<PlanDesignUnitRow | null>
  claimUnit(userId: string, language: string, unitId: string, now: number): Promise<boolean>
  saveUnit(userId: string, language: string, unitId: string, detail: UnitDetail): Promise<void>
  failUnit(userId: string, language: string, unitId: string): Promise<void>
}

interface DesignRowDb {
  attempt_id: string
  status: RoadmapStatus
  request: DesignRequest
  roadmap: DesignedPlan | null
  error: string | null
  started_at: string
}

interface UnitRowDb {
  unit_id: string
  status: UnitStatus
  detail: UnitDetail | null
  started_at: string
}

const designFromDb = (r: DesignRowDb): PlanDesignRow => ({
  attemptId: r.attempt_id,
  status: r.status,
  request: r.request,
  roadmap: r.roadmap,
  error: r.error,
  startedAt: Date.parse(r.started_at),
})

const unitFromDb = (r: UnitRowDb): PlanDesignUnitRow => ({
  unitId: r.unit_id,
  status: r.status,
  detail: r.detail,
  startedAt: Date.parse(r.started_at),
})

const iso = (ms: number) => new Date(ms).toISOString()

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

export function createSupabaseDesignStore(supabase: SupabaseClient): DesignStore {
  return {
    async getDesign(userId, language) {
      const { data, error } = await supabase
        .from('plan_designs')
        .select('attempt_id, status, request, roadmap, error, started_at')
        .eq('user_id', userId)
        .eq('language', language)
        .maybeSingle()
      check(error)
      return data ? designFromDb(data as DesignRowDb) : null
    },

    async startRoadmap(userId, language, attemptId, request, now) {
      // Unit rows belong to the roadmap they were designed against.
      const cleared = await supabase.from('plan_design_units').delete().eq('user_id', userId).eq('language', language)
      check(cleared.error)
      const { error } = await supabase.from('plan_designs').upsert(
        {
          user_id: userId,
          language,
          attempt_id: attemptId,
          status: 'designing',
          request,
          roadmap: null,
          error: null,
          started_at: iso(now),
          updated_at: iso(now),
        },
        { onConflict: 'user_id,language' },
      )
      check(error)
    },

    async saveRoadmap(userId, language, attemptId, roadmap, now) {
      const { error } = await supabase
        .from('plan_designs')
        .update({ status: 'roadmap', roadmap, error: null, updated_at: iso(now) })
        .eq('user_id', userId)
        .eq('language', language)
        .eq('attempt_id', attemptId)
      check(error)
    },

    async failRoadmap(userId, language, attemptId, message, now) {
      const { error } = await supabase
        .from('plan_designs')
        .update({ status: 'failed', error: message, updated_at: iso(now) })
        .eq('user_id', userId)
        .eq('language', language)
        .eq('attempt_id', attemptId)
      check(error)
    },

    async listUnits(userId, language) {
      const { data, error } = await supabase
        .from('plan_design_units')
        .select('unit_id, status, detail, started_at')
        .eq('user_id', userId)
        .eq('language', language)
      check(error)
      return (data as UnitRowDb[]).map(unitFromDb)
    },

    async getUnit(userId, language, unitId) {
      const { data, error } = await supabase
        .from('plan_design_units')
        .select('unit_id, status, detail, started_at')
        .eq('user_id', userId)
        .eq('language', language)
        .eq('unit_id', unitId)
        .maybeSingle()
      check(error)
      return data ? unitFromDb(data as UnitRowDb) : null
    },

    async claimUnit(userId, language, unitId, now) {
      const inserted = await supabase
        .from('plan_design_units')
        .upsert(
          { user_id: userId, language, unit_id: unitId, status: 'designing', started_at: iso(now) },
          { onConflict: 'user_id,language,unit_id', ignoreDuplicates: true },
        )
        .select('unit_id')
      check(inserted.error)
      if (inserted.data && inserted.data.length > 0) return true

      const cutoff = iso(now - STALE_AFTER_MS)
      const reclaimed = await supabase
        .from('plan_design_units')
        .update({ status: 'designing', detail: null, started_at: iso(now) })
        .eq('user_id', userId)
        .eq('language', language)
        .eq('unit_id', unitId)
        .or(`status.eq.failed,and(status.eq.designing,started_at.lt.${cutoff})`)
        .select('unit_id')
      check(reclaimed.error)
      return (reclaimed.data?.length ?? 0) === 1
    },

    async saveUnit(userId, language, unitId, detail) {
      const { error } = await supabase
        .from('plan_design_units')
        .update({ status: 'ready', detail })
        .eq('user_id', userId)
        .eq('language', language)
        .eq('unit_id', unitId)
      check(error)
    },

    async failUnit(userId, language, unitId) {
      const { error } = await supabase
        .from('plan_design_units')
        .update({ status: 'failed' })
        .eq('user_id', userId)
        .eq('language', language)
        .eq('unit_id', unitId)
      check(error)
    },
  }
}

export function createMemoryDesignStore(): DesignStore & {
  designs: Map<string, PlanDesignRow>
  units: Map<string, PlanDesignUnitRow>
} {
  const designs = new Map<string, PlanDesignRow>()
  const units = new Map<string, PlanDesignUnitRow>()
  const key = (userId: string, language: string) => `${userId}|${language}`
  const unitKey = (userId: string, language: string, unitId: string) => `${userId}|${language}|${unitId}`
  return {
    designs,
    units,
    async getDesign(userId, language) {
      return designs.get(key(userId, language)) ?? null
    },
    async startRoadmap(userId, language, attemptId, request, now) {
      for (const k of [...units.keys()]) if (k.startsWith(`${key(userId, language)}|`)) units.delete(k)
      designs.set(key(userId, language), { attemptId, status: 'designing', request, roadmap: null, error: null, startedAt: now })
    },
    async saveRoadmap(userId, language, attemptId, roadmap) {
      const row = designs.get(key(userId, language))
      if (row && row.attemptId === attemptId) designs.set(key(userId, language), { ...row, status: 'roadmap', roadmap, error: null })
    },
    async failRoadmap(userId, language, attemptId, error) {
      const row = designs.get(key(userId, language))
      if (row && row.attemptId === attemptId) designs.set(key(userId, language), { ...row, status: 'failed', error })
    },
    async listUnits(userId, language) {
      return [...units.entries()].filter(([k]) => k.startsWith(`${key(userId, language)}|`)).map(([, v]) => v)
    },
    async getUnit(userId, language, unitId) {
      return units.get(unitKey(userId, language, unitId)) ?? null
    },
    async claimUnit(userId, language, unitId, now) {
      const k = unitKey(userId, language, unitId)
      const row = units.get(k)
      if (row && effectiveStatus(row, now) !== 'failed') return false
      units.set(k, { unitId, status: 'designing', detail: null, startedAt: now })
      return true
    },
    async saveUnit(userId, language, unitId, detail) {
      const k = unitKey(userId, language, unitId)
      const row = units.get(k)
      if (row) units.set(k, { ...row, status: 'ready', detail })
    },
    async failUnit(userId, language, unitId) {
      const k = unitKey(userId, language, unitId)
      const row = units.get(k)
      if (row) units.set(k, { ...row, status: 'failed' })
    },
  }
}
