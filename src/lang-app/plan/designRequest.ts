import type { LearnerBrief } from '@/lang-app/memory/types'
import type { DesignRequest } from './designStore'

const SHORT = 1000
const LONG = 20000

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const list = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 20 && v.every(s => text(s, SHORT))

function parseBrief(raw: unknown): LearnerBrief | null {
  if (raw === undefined || raw === null) return {}
  if (typeof raw !== 'object' || Array.isArray(raw)) return null
  const b = raw as Record<string, unknown>
  const brief: LearnerBrief = {}
  if (b.timeAvailable !== undefined) {
    if (!text(b.timeAvailable, SHORT)) return null
    brief.timeAvailable = b.timeAvailable
  }
  if (b.register !== undefined) {
    if (!text(b.register, SHORT)) return null
    brief.register = b.register
  }
  if (b.prioritySituations !== undefined) {
    if (!list(b.prioritySituations)) return null
    brief.prioritySituations = b.prioritySituations
  }
  if (b.exclusions !== undefined) {
    if (!list(b.exclusions)) return null
    brief.exclusions = b.exclusions
  }
  if (b.notes !== undefined) {
    if (!text(b.notes, LONG)) return null
    brief.notes = b.notes
  }
  return brief
}

// The request body comes from the browser; only the shape the designer reads is kept.
export function parseDesignRequest(raw: unknown): DesignRequest | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (!text(r.goal, SHORT) || !r.goal.trim()) return null
  if (typeof r.isDefault !== 'boolean') return null
  if (!text(r.level, SHORT) || !r.level.trim()) return null
  const brief = parseBrief(r.brief)
  if (!brief) return null
  if (r.learnerContext !== undefined && r.learnerContext !== null && !text(r.learnerContext, LONG)) return null
  const origin =
    text(r.goalOptionId, SHORT) && text(r.levelOptionId, SHORT) ? { goalId: r.goalOptionId, levelId: r.levelOptionId } : undefined
  return {
    goal: r.goal,
    isDefault: r.isDefault,
    level: r.level,
    brief,
    learnerContext: (r.learnerContext as string | null | undefined) ?? null,
    ...(origin ? { origin } : {}),
  }
}
