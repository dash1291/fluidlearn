import type { LanguageMemoryData, LearningPlan, Phrase, Unit } from './types'
import { findUnit } from '../plan/progress'

export function inferLevel(data: LanguageMemoryData): LanguageMemoryData['inferredLevel'] {
  if (data.sessionCount >= 20 && data.totalCorrect / Math.max(data.totalExercises, 1) > 0.75) {
    return 'advanced'
  }
  if (data.sessionCount >= 5) return 'intermediate'
  return 'beginner'
}

export function lastActivity(data: LanguageMemoryData): number {
  const wordTimes = Object.values(data.words ?? {}).map(w => w.lastSeen)
  return Math.max(data.lastSessionDate ?? 0, data.learningPlan?.updatedAt ?? 0, ...wordTimes)
}

const STATUS_ICON = { completed: '✓', in_progress: '▶', pending: '○' } as const

function bulletList(items: string[]): string {
  return items.map(i => `  - ${i}`).join('\n')
}

function formatPhrase(p: Phrase): string {
  return `${p.native} (${p.romanized}) — ${p.english}${p.note ? ` [${p.note}]` : ''}`
}

export function formatUnitSpec(unit: Unit): string {
  const d = unit.detail
  const sections = [
    `Current unit [${unit.id}]: ${unit.title}`,
    unit.objectives.length ? `Objectives:\n${bulletList(unit.objectives)}` : null,
    d?.goalPhrases?.length ? `Goal phrases (what the learner must be able to say by the end):\n${bulletList(d.goalPhrases.map(formatPhrase))}` : null,
    d?.grammar?.length
      ? `Rules the goal phrases run on:\n${d.grammar
          .map(
            g =>
              `  * ${g.pattern} — ${g.meaning}${g.buildsOn ? ` (builds on ${g.buildsOn})` : ''}${g.trap ? `\n    Trap: ${g.trap}` : ''}\n${g.examples
                .map(e => `    - ${formatPhrase(e)}`)
                .join('\n')}`,
          )
          .join('\n')}`
      : null,
    d?.vocabulary?.length ? `Additional vocabulary:\n${bulletList(d.vocabulary.map(formatPhrase))}` : null,
    d?.productionTasks?.length
      ? `Production tasks (learner must build these, they appear in no table):\n${d.productionTasks.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}`
      : null,
    d?.dialogue?.length
      ? `Dialogue for role-play:\n${d.dialogue.map(l => `  ${l.speaker}: ${l.native} (${l.romanized}) — ${l.english}`).join('\n')}`
      : null,
    d?.exerciseProgression?.length
      ? `Suggested progression:\n${d.exerciseProgression.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}`
      : null,
    unit.masteryCriteria.length ? `Mastery criteria:\n${bulletList(unit.masteryCriteria)}` : null,
    d?.pitfalls?.length ? `Pitfalls for English speakers:\n${bulletList(d.pitfalls)}` : null,
    d?.uncertainties?.length ? `Flag once to the learner if relevant:\n${bulletList(d.uncertainties)}` : null,
    d ? null : 'This unit has no prepared phrases or progression; teach toward its objectives using your own judgement.',
  ]
  return sections.filter(Boolean).join('\n')
}

export function formatRoadmap(plan: LearningPlan): string {
  return plan.milestones
    .map(m => {
      const line = `${STATUS_ICON[m.status]} [${m.id}] ${m.title}`
      if (m.status !== 'in_progress' || !m.units?.length) return line
      const units = m.units.map(u => `    ${STATUS_ICON[u.status]} [${u.id}] ${u.title}`).join('\n')
      return `${line}\n${units}`
    })
    .join('\n')
}

export function buildMemoryContext(data: LanguageMemoryData | null): string | null {
  if (!data) return null
  // Brand-new learner with no plan yet — nothing useful to inject.
  if (data.sessionCount === 0 && !data.learningPlan) return null

  const weakWords = Object.entries(data.words)
    .filter(([, w]) => w.incorrectCount > w.correctCount)
    .sort((a, b) => b[1].incorrectCount - a[1].incorrectCount)
    .slice(0, 8)
    .map(([word]) => word)

  const daysSinceLast = data.lastSessionDate
    ? Math.floor((Date.now() - data.lastSessionDate) / 86_400_000)
    : null

  const plan = data.learningPlan
  const currentUnit =
    plan?.currentUnitId ? findUnit(plan, plan.currentUnitId)?.unit ?? null : null

  const lines = [
    data.sessionCount > 0 ? `Sessions completed: ${data.sessionCount}` : null,
    data.sessionCount > 0 ? `Inferred level: ${inferLevel(data)}` : null,
    data.userPreferences ? `Learner preferences:\n${data.userPreferences}` : null,
    weakWords.length > 0 ? `Words to revisit: ${weakWords.join(', ')}` : null,
    daysSinceLast !== null ? `Days since last session: ${daysSinceLast}` : null,
    plan ? `Current goal: ${plan.goal}` : null,
    plan?.pronunciationRules?.length ? `Pronunciation rules (teach briefly in the first unit, then just correct against them):\n${bulletList(plan.pronunciationRules)}` : null,
    plan?.cultureNotes?.length ? `Culture and etiquette for this goal:\n${bulletList(plan.cultureNotes)}` : null,
    plan ? `Roadmap (▶ = in progress):\n${formatRoadmap(plan)}` : null,
    currentUnit ? formatUnitSpec(currentUnit) : null,
  ].filter(Boolean)

  return lines.join('\n')
}
