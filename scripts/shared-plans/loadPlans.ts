import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import type { DesignedPlan, UnitDetail } from '../../src/lang-app/memory/types'
import { getLanguage } from '../../src/lang-app/config'
import { ensureRoadmap, ensureUnit, sharedProfile } from '../../src/lang-app/plan/sharedPlans'
import type { SharedPlanStore } from '../../src/lang-app/plan/sharedPlans'
import { validateRoadmap, validateUnit } from '../../src/lang-app/plan/validatePlan'
import { readJson } from './common'
import type { PlanDir } from './common'

export interface Accepted {
  roadmap?: DesignedPlan
  unit?: { unitId: string; detail: UnitDetail }
}

export type Outcome = { status: 'loaded' | 'already ready' } | { status: 'failed'; reason: string }

export interface PlanResult {
  roadmap?: Outcome
  unit?: Outcome & { unitId: string }
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err))

// Reads and re-validates the accepted files of one directory. The goal and level
// texts must still equal the option's: a changed option needs a new id.
export function readAccepted(entry: PlanDir): { ok: true; value: Accepted } | { ok: false; errors: string[] } {
  const profile = sharedProfile(entry)
  if (!profile) return { ok: false, errors: [`${entry.goalId} / ${entry.levelId} are not option ids in options.ts`] }
  if (!getLanguage(entry.language)) return { ok: false, errors: [`${entry.language} is not a language in config.ts`] }

  const errors: string[] = []
  const value: Accepted = {}
  try {
    const stored = readJson(join(entry.dir, 'roadmap.json')) as DesignedPlan | undefined
    if (stored) {
      const checked = validateRoadmap(stored, profile, typeof stored.designedBy === 'string' ? stored.designedBy : '')
      if (!checked.ok) errors.push(...checked.errors.map(e => `roadmap.json: ${e}`))
      else if (!checked.value.designedBy.trim()) errors.push('roadmap.json: designedBy is empty')
      else if (stored.goal !== profile.goal || stored.level !== profile.level || stored.isDefault !== profile.isDefault) {
        errors.push('roadmap.json: goal, level or isDefault differ from the option; run accept.ts again')
      } else value.roadmap = checked.value
    }

    const storedUnit = readJson(join(entry.dir, 'unit.json')) as { unitId?: unknown; detail?: unknown } | undefined
    if (storedUnit) {
      const against = value.roadmap ?? stored
      if (typeof storedUnit.unitId !== 'string') errors.push('unit.json: unitId is missing')
      else if (!against) errors.push('unit.json: there is no valid roadmap.json to check it against')
      else {
        const checked = validateUnit(storedUnit.detail, against, storedUnit.unitId)
        if (!checked.ok) errors.push(...checked.errors.map(e => `unit.json: ${e}`))
        else value.unit = { unitId: storedUnit.unitId, detail: checked.value }
      }
    }
  } catch (err) {
    errors.push(messageOf(err))
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value }
}

// Goes through ensureRoadmap and ensureUnit so a ready row is never changed.
// Nothing is claimed when a file is invalid.
export async function loadPlan(store: SharedPlanStore, entry: PlanDir): Promise<PlanResult> {
  const read = readAccepted(entry)
  if (!read.ok) {
    const failed: Outcome = { status: 'failed', reason: read.errors.join('; ') }
    return { roadmap: failed }
  }
  const { roadmap, unit } = read.value
  const key = { language: entry.language, goalId: entry.goalId, levelId: entry.levelId }
  const languageName = getLanguage(entry.language)!.name
  const result: PlanResult = {}
  let storedRoadmap: DesignedPlan | undefined

  if (roadmap) {
    let designed = false
    try {
      storedRoadmap = await ensureRoadmap(
        {
          store,
          design: async () => {
            designed = true
            return roadmap
          },
        },
        key,
        languageName,
      )
      result.roadmap = { status: designed ? 'loaded' : 'already ready' }
    } catch (err) {
      result.roadmap = { status: 'failed', reason: messageOf(err) }
      return result
    }
  }

  if (unit && roadmap && !isDeepStrictEqual(storedRoadmap, roadmap)) {
    result.unit = {
      unitId: unit.unitId,
      status: 'failed',
      reason: 'the stored roadmap is not the one in roadmap.json, so the unit was written for a different roadmap',
    }
  } else if (unit) {
    let designed = false
    try {
      await ensureUnit(
        {
          store,
          expand: async () => {
            designed = true
            return unit.detail
          },
        },
        key,
        unit.unitId,
        languageName,
      )
      result.unit = { unitId: unit.unitId, status: designed ? 'loaded' : 'already ready' }
    } catch (err) {
      result.unit = { unitId: unit.unitId, status: 'failed', reason: messageOf(err) }
    }
  }
  return result
}

const describe = (what: string, o: Outcome) => (o.status === 'failed' ? `${what} failed: ${o.reason}` : `${what} ${o.status}`)

export function formatResult(entry: PlanDir, result: PlanResult): string {
  const parts = [
    result.roadmap && describe('roadmap', result.roadmap),
    result.unit && describe(`unit ${result.unit.unitId}`, result.unit),
  ].filter(Boolean)
  return `${entry.language} ${entry.goalId}/${entry.levelId}: ${parts.join(', ')}`
}

export function describeDryRun(entry: PlanDir): string {
  const read = readAccepted(entry)
  const where = `${entry.language} ${entry.goalId}/${entry.levelId}`
  if (!read.ok) return `${where}: invalid, would not load: ${read.errors.join('; ')}`
  const { roadmap, unit } = read.value
  const parts = [
    roadmap && 'would load roadmap unless a ready one exists',
    unit && `would load unit ${unit.unitId} unless a ready one exists`,
  ].filter(Boolean)
  return `${where}: ${parts.join(', ')}`
}
