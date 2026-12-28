import type {
  DesignedPlan,
  LanguageMemoryData,
  LearningPlan,
  Milestone,
  UnitDetail,
  WordRecord,
} from './types'
import { findUnit, nextUnitAfter } from '../plan/progress'
import { normaliseKey } from './normaliseKey'
import { inferLevel } from './context'

export const SESSION_GAP_MS = 30 * 60 * 1000

export const TUTOR_GRADED_TOOLS = new Set(['show_fill_blank', 'show_translation', 'show_multiple_choice', 'show_arrange'])

export function emptyMemoryData(): LanguageMemoryData {
  return {
    sessionCount: 0,
    lastSessionDate: null,
    totalExercises: 0,
    totalCorrect: 0,
    inferredLevel: 'beginner',
    words: {},
    userPreferences: null,
    totalStudyTimeSeconds: 0,
    learningPlan: null,
  }
}

const copy = (data: LanguageMemoryData): LanguageMemoryData => structuredClone(data)

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined)

// The word being practised in a tool call, with its English meaning. Whole
// sentences are not vocabulary, so translation exercises count only when the
// answer is at most two words.
function extractWord(toolName: string, input: Record<string, unknown>): { word: string; meaning?: string } | null {
  switch (toolName) {
    case 'show_flashcard': {
      const word = str(input.front)
      return word ? { word, meaning: str(input.back) } : null
    }
    case 'show_fill_blank': {
      const word = str(input.correct_answer)
      return word ? { word, meaning: str(input.answer_meaning) } : null
    }
    case 'show_translation': {
      const word = str(input.correct_answer)
      if (!word || input.direction !== 'to_target' || word.trim().split(/\s+/).length > 2) return null
      return { word, meaning: str(input.prompt) }
    }
    default:
      return null
  }
}

function isCorrectResult(toolName: string, result: unknown): boolean {
  if (!result || typeof result !== 'object') return false
  const r = result as Record<string, unknown>
  if (toolName === 'show_flashcard') return r.rating === 'good' || r.rating === 'easy'
  return r.is_correct === true
}

export function touchSession(data: LanguageMemoryData, now: number): LanguageMemoryData {
  const next = copy(data)
  const isNew = next.lastSessionDate === null || now - next.lastSessionDate > SESSION_GAP_MS
  if (isNew) next.sessionCount++
  next.lastSessionDate = now
  return next
}

export function recordExerciseResult(
  data: LanguageMemoryData,
  toolName: string,
  input: Record<string, unknown>,
  result: unknown,
  now = Date.now(),
): LanguageMemoryData {
  const next = copy(data)
  const correct = isCorrectResult(toolName, result)
  next.totalExercises++
  if (correct) next.totalCorrect++
  next.inferredLevel = inferLevel(next)

  const entry = extractWord(toolName, input)
  if (!entry) return next
  const existing: WordRecord = next.words[entry.word] ?? { correctCount: 0, incorrectCount: 0, lastSeen: now }
  const fromExercise = entry.meaning ?? (existing.meaningSource === 'exercise' ? existing.meaning : undefined)
  const meaning = fromExercise ?? existing.meaning
  next.words[entry.word] = {
    correctCount: existing.correctCount + (correct ? 1 : 0),
    incorrectCount: existing.incorrectCount + (correct ? 0 : 1),
    lastSeen: now,
    ...(meaning ? { meaning, meaningSource: fromExercise ? 'exercise' : existing.meaningSource } : {}),
  }
  return next
}

// A meaning supplied by the exercise itself is kept; a looked-up one may be
// replaced by a later lookup.
export function setWordMeanings(data: LanguageMemoryData, meanings: Record<string, string>): LanguageMemoryData {
  const next = copy(data)
  for (const [word, meaning] of Object.entries(meanings)) {
    const record = next.words[word]
    if (!record || record.meaningSource === 'exercise' || !meaning.trim()) continue
    record.meaning = meaning.trim()
    record.meaningSource = 'lookup'
  }
  return next
}

export function recordVocabulary(
  data: LanguageMemoryData,
  words: { word: string; translation: string; pronunciation?: string }[],
  now = Date.now(),
): LanguageMemoryData {
  const next = copy(data)
  const vocabulary = next.vocabulary ?? {}
  for (const w of words) {
    const key = normaliseKey(w.word)
    if (!key || vocabulary[key]) continue
    vocabulary[key] = {
      word: w.word,
      translation: w.translation,
      ...(w.pronunciation ? { pronunciation: w.pronunciation } : {}),
      firstSeen: now,
    }
  }
  next.vocabulary = vocabulary
  return next
}

export function updatePreferences(data: LanguageMemoryData, preferences: string): LanguageMemoryData {
  return { ...copy(data), userPreferences: preferences }
}

export function activateMilestone(plan: LearningPlan, milestone: Milestone | undefined): void {
  if (!milestone) {
    plan.currentMilestoneId = null
    plan.currentUnitId = null
    return
  }
  milestone.status = 'in_progress'
  plan.currentMilestoneId = milestone.id
  const firstUnit = milestone.units?.find(u => u.status !== 'completed')
  if (firstUnit) firstUnit.status = 'in_progress'
  plan.currentUnitId = firstUnit?.id ?? null
}

export function setPlan(data: LanguageMemoryData, designed: DesignedPlan, now = Date.now()): LanguageMemoryData {
  const next = copy(data)
  const plan: LearningPlan = {
    goal: designed.goal,
    isDefault: designed.isDefault,
    level: designed.level,
    brief: designed.brief,
    pronunciationRules: designed.pronunciationRules,
    cultureNotes: designed.cultureNotes,
    designedBy: designed.designedBy,
    origin: designed.origin,
    milestones: designed.milestones.map(m => ({
      id: m.id,
      title: m.title,
      description: m.description,
      status: 'pending',
      units: m.units.map(u => ({ ...u, status: 'pending' as const })),
    })),
    currentMilestoneId: null,
    currentUnitId: null,
    createdAt: data.learningPlan?.createdAt ?? now,
    updatedAt: now,
  }
  activateMilestone(plan, plan.milestones[0])
  next.learningPlan = plan
  return next
}

export function finishMilestone(plan: LearningPlan, milestone: Milestone, now: number): void {
  milestone.status = 'completed'
  milestone.units?.forEach(u => {
    u.status = 'completed'
  })
  const index = plan.milestones.indexOf(milestone)
  activateMilestone(plan, plan.milestones[index + 1])
  plan.updatedAt = now
}

export function completeUnit(data: LanguageMemoryData, unitId: string, now = Date.now()): LanguageMemoryData {
  const next = copy(data)
  const plan = next.learningPlan
  if (!plan) return next
  const found = findUnit(plan, unitId)
  if (!found) return next

  const following = nextUnitAfter(plan, unitId)
  found.unit.status = 'completed'
  if (!following || following.milestone !== found.milestone) {
    finishMilestone(plan, found.milestone, now)
    return next
  }
  following.unit.status = 'in_progress'
  plan.currentUnitId = following.unit.id
  plan.currentMilestoneId = found.milestone.id
  plan.updatedAt = now
  return next
}

export function completeMilestone(data: LanguageMemoryData, id: string, now = Date.now()): LanguageMemoryData {
  const next = copy(data)
  const plan = next.learningPlan
  const milestone = plan?.milestones.find(m => m.id === id)
  if (plan && milestone) finishMilestone(plan, milestone, now)
  return next
}

export function setUnitDetail(
  data: LanguageMemoryData,
  unitId: string,
  detail: UnitDetail,
  now = Date.now(),
): LanguageMemoryData {
  const next = copy(data)
  const plan = next.learningPlan
  const found = plan ? findUnit(plan, unitId) : null
  if (!plan || !found) return next
  found.unit.detail = detail
  plan.updatedAt = now
  return next
}

export interface AnsweredCard {
  toolCallId: string
  toolName: string
  input: Record<string, unknown>
  details: Record<string, unknown>
}

// The card a tool result answers, found among the tool calls of the stored
// history. Null when the result is not for a call the server issued.
export function answeredCard(history: unknown[], toolResult: unknown): AnsweredCard | null {
  const r = toolResult as { role?: string; toolCallId?: unknown; toolName?: unknown; details?: unknown } | null
  if (!r || r.role !== 'toolResult' || typeof r.toolCallId !== 'string') return null
  for (const m of history as { role?: string; content?: unknown }[]) {
    if (m?.role !== 'assistant' || !Array.isArray(m.content)) continue
    for (const block of m.content as { type?: string; id?: string; name?: string; arguments?: unknown }[]) {
      if (block?.type === 'toolCall' && block.id === r.toolCallId && typeof block.name === 'string') {
        return {
          toolCallId: block.id,
          toolName: block.name,
          input: (block.arguments && typeof block.arguments === 'object' ? block.arguments : {}) as Record<string, unknown>,
          details: (r.details && typeof r.details === 'object' ? r.details : {}) as Record<string, unknown>,
        }
      }
    }
  }
  return null
}

// What the learner's answer to a card changes, other than a tutor-graded card
// (scored when the tutor's verdict arrives) and a plan card.
export function applyAnswer(data: LanguageMemoryData, card: AnsweredCard, now = Date.now()): LanguageMemoryData | null {
  const { toolName, input, details } = card
  if (details.skipped === true) return null
  if (toolName === 'ask_choice' || toolName === 'set_learning_plan' || toolName === 'update_learning_plan') return null
  if (TUTOR_GRADED_TOOLS.has(toolName)) return null
  return recordExerciseResult(data, toolName, input, details, now)
}

// The learner accepted the progress card: complete what the call named, or the
// current unit or milestone, then give the next unit the detail already
// designed for it.
export function applyPlanProgress(
  data: LanguageMemoryData,
  input: Record<string, unknown>,
  designedDetail: (unitId: string) => UnitDetail | null,
  now = Date.now(),
): LanguageMemoryData | null {
  const plan = data.learningPlan
  const unitId = typeof input.completedUnitId === 'string' ? input.completedUnitId : undefined
  const milestoneId = typeof input.completedMilestoneId === 'string' ? input.completedMilestoneId : undefined

  let next: LanguageMemoryData
  if (unitId) next = completeUnit(data, unitId, now)
  else if (milestoneId) next = completeMilestone(data, milestoneId, now)
  else if (plan?.currentUnitId) next = completeUnit(data, plan.currentUnitId, now)
  else if (plan?.currentMilestoneId) next = completeMilestone(data, plan.currentMilestoneId, now)
  else return null

  const upNext = next.learningPlan?.currentUnitId
  const found = upNext && next.learningPlan ? findUnit(next.learningPlan, upNext) : null
  if (upNext && found && !found.unit.detail) {
    const detail = designedDetail(upNext)
    if (detail) next = setUnitDetail(next, upNext, detail, now)
  }
  return next
}
