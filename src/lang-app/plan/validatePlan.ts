import { Value } from 'typebox/value'
import type { TSchema } from 'typebox'
import type { DesignedPlan, UnitDetail } from '@/lang-app/memory/types'
import { SUBMIT_PLAN, SUBMIT_UNIT, toRoadmap, toUnitDetail } from './designerSpec'
import type { LearnerProfile } from './designerSpec'

export type Validated<T> = { ok: true; value: T } | { ok: false; errors: string[] }

function schemaErrors(schema: TSchema, raw: unknown): string[] {
  return [...Value.Errors(schema, raw)].map(e => {
    const where = e.instancePath ? e.instancePath.slice(1).replace(/\//g, '.') : 'the object'
    return `${where}: ${e.message}`
  })
}

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
}

// The app's normalisers drop what they cannot read and ignore the size limits
// in the schema; this refuses it instead.
export function validateRoadmap(
  raw: unknown,
  profile: Pick<LearnerProfile, 'goal' | 'isDefault' | 'level' | 'brief'>,
  designedBy: string,
): Validated<DesignedPlan> {
  const errors = schemaErrors(SUBMIT_PLAN.parameters as TSchema, raw)
  if (errors.length > 0) return { ok: false, errors }

  const args = raw as {
    milestones: { id: string; units: { id: string; buildsOn?: string[] }[] }[]
  }
  const milestones = args.milestones
  const units = milestones.flatMap(m => m.units)
  const unitIds = units.map(u => u.id)

  for (const id of duplicates(milestones.map(m => m.id))) errors.push(`milestone id ${id} is used more than once`)
  for (const id of duplicates(unitIds)) errors.push(`unit id ${id} is used more than once`)
  for (const u of units) {
    for (const target of u.buildsOn ?? []) {
      if (!unitIds.includes(target)) errors.push(`unit ${u.id} builds on ${target}, which is not a unit in the roadmap`)
    }
    if ('detail' in u) errors.push(`unit ${u.id} carries detail; the roadmap holds no unit detail`)
  }
  if (errors.length > 0) return { ok: false, errors }

  return {
    ok: true,
    value: toRoadmap(args as unknown as Record<string, unknown>, { ...profile, language: '', languageName: '' }, designedBy),
  }
}

export function validateUnit(
  raw: unknown,
  roadmap: Pick<DesignedPlan, 'milestones'>,
  unitId: string,
): Validated<UnitDetail> {
  const errors: string[] = []
  if (!roadmap.milestones.some(m => m.units.some(u => u.id === unitId))) {
    errors.push(`unit ${unitId} is not in the roadmap`)
  }
  errors.push(...schemaErrors(SUBMIT_UNIT.parameters as TSchema, raw))
  if (errors.length > 0) return { ok: false, errors }

  const args = raw as {
    goalPhrases: Record<string, string>[]
    vocabulary: Record<string, string>[]
    grammar: { pattern: string; examples: Record<string, string>[] }[]
    dialogue: Record<string, string>[]
  }
  const check = (where: string, list: Record<string, string>[], fields = ['native', 'romanized', 'english']) =>
    list.forEach((p, i) => {
      for (const field of fields) {
        if (p[field].trim() === '') errors.push(`${where}[${i}].${field} is empty`)
      }
    })
  check('goalPhrases', args.goalPhrases)
  check('vocabulary', args.vocabulary)
  args.grammar.forEach((g, i) => check(`grammar[${i}].examples`, g.examples))
  check('dialogue', args.dialogue, ['speaker', 'native', 'romanized', 'english'])
  if (errors.length > 0) return { ok: false, errors }

  return { ok: true, value: toUnitDetail(raw as Record<string, unknown>) }
}
