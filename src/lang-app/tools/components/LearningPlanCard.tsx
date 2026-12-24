'use client'

import { useEffect, useRef } from 'react'
import type { ExerciseComponentProps } from '@fluid/ui'
import type { DesignedMilestone, UnitDetail } from '@/lang-app/memory/types'
import { cardClass } from './FeedbackBand'
import { findGoalOption, findLevelOption } from '@/lang-app/plan/options'
import { usePlanDesignActions } from './planDesign'
import type { PlanRequestInput } from './planDesign'

interface LearningPlanInput {
  goal?: string
  level?: string
  isDefault?: boolean
  goalOptionId?: string
  levelOptionId?: string
  timeAvailable?: string
  register?: string
  prioritySituations?: string[]
  exclusions?: string[]
  notes?: string
  milestones?: DesignedMilestone[]
  completedUnitId?: string
  completedMilestoneId?: string
  nextUnitId?: string
  nextUnitDetail?: UnitDetail
  designFailed?: boolean
}

export function LearningPlanCard({
  input,
  submitted,
  result,
  onSubmit,
  toolCallId,
}: ExerciseComponentProps<LearningPlanInput, { accepted?: boolean; skipped?: boolean }>) {
  const { roadmapState, isLatestPlanCard, startRoadmap, storedPlan, unitPrep, requestUnit, retryRoadmap, reloadPlan } = usePlanDesignActions()
  const accepted = result?.accepted === true
  const milestones = input.milestones ?? []
  // A plan request replayed from history carries only the tutor's inputs, not
  // the designed milestones, so it is drawn from the stored plan; a progress
  // update carries neither.
  const isPlan = milestones.length > 0
  const isReplayedPlan = !isPlan && typeof input.goal === 'string'
  const isUpdate = !isPlan && !isReplayedPlan
  const plan = isPlan
    ? { goal: input.goal, level: input.level, milestones }
    : isReplayedPlan
      ? storedPlan()
      : null

  // The ref guard avoids a double submit under React StrictMode's dev remount.
  const nextUnitId = isUpdate && !input.nextUnitDetail ? input.nextUnitId : undefined
  const nextPrep = nextUnitId ? unitPrep(nextUnitId) : 'ready'
  const acknowledged = useRef(false)
  useEffect(() => {
    if (!isUpdate || submitted || acknowledged.current || nextPrep !== 'ready') return
    acknowledged.current = true
    onSubmit({ accepted: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextPrep])

  const requested = useRef(false)
  useEffect(() => {
    if (!nextUnitId || submitted || requested.current || nextPrep === 'ready') return
    requested.current = true
    requestUnit(nextUnitId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const awaitingDesign = isReplayedPlan && !plan
  const startsDesign = awaitingDesign && !submitted && roadmapState === 'none' && isLatestPlanCard(toolCallId)
  useEffect(() => {
    if (startsDesign) startRoadmap(requestOf(input))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsDesign])

  if (input.designFailed) {
    return (
      <div className={cardClass(submitted)}>
        <div className="exercise-card-header">
          <span className="exercise-label">Learning Plan</span>
        </div>
        <p style={{ margin: '0 0 12px' }}>Plan design did not finish</p>
        {!submitted && (
          <button className="btn-secondary" onClick={() => retryRoadmap()}>
            Try again
          </button>
        )}
      </div>
    )
  }

  if (isUpdate) {
    return (
      <div className={cardClass(submitted)}>
        <div className="exercise-card-header">
          <span className="exercise-label">Progress</span>
        </div>
        <p style={{ margin: 0 }}>
          ✓ {input.completedMilestoneId ? 'Milestone' : 'Unit'} complete
          {input.nextUnitId && nextPrep === 'ready' ? ' — next unit ready.' : '.'}
        </p>
        {!submitted && nextPrep === 'preparing' && (
          <p style={{ margin: '8px 0 0', opacity: 'var(--faded)' }}>Preparing your next unit</p>
        )}
        {!submitted && nextPrep === 'failed' && nextUnitId && (
          <button className="btn-secondary" style={{ marginTop: '8px' }} onClick={() => requestUnit(nextUnitId)}>
            Try again
          </button>
        )}
      </div>
    )
  }

  if (!plan) {
    return (
      <div className={cardClass(submitted)}>
        <div className="exercise-card-header">
          <span className="exercise-label">Learning Plan</span>
        </div>
        <h3 style={{ fontWeight: 600, marginBottom: '4px' }}>{findGoalOption(input.goalOptionId)?.label ?? input.goal}</h3>
        {(findLevelOption(input.levelOptionId)?.label ?? input.level) && (
          <p style={{ margin: '0 0 12px', fontSize: 15, opacity: 'var(--faded)' }}>
            starting from: {findLevelOption(input.levelOptionId)?.label ?? input.level}
          </p>
        )}
        {roadmapState === 'designing' && (
          <p style={{ margin: 0 }}>Your plan is being designed. This takes a few minutes. You can leave the app.</p>
        )}
        {roadmapState === 'failed' && (
          <>
            <p style={{ margin: '0 0 12px' }}>Plan design did not finish</p>
            <button className="btn-secondary" onClick={() => retryRoadmap(requestOf(input))}>
              Try again
            </button>
          </>
        )}
        {roadmapState === 'error' && awaitingDesign && !submitted && isLatestPlanCard(toolCallId) && (
          <>
            <p style={{ margin: '0 0 12px' }}>Could not load your plan</p>
            <button className="btn-secondary" onClick={reloadPlan}>
              Try again
            </button>
          </>
        )}
        {submitted && accepted && <p className="submitted-label">Learning plan accepted</p>}
      </div>
    )
  }

  const unitCount = plan.milestones.reduce((n, m) => n + m.units.length, 0)
  const firstUnit = plan.milestones[0]?.units[0]
  const firstPrep = !firstUnit || firstUnit.detail ? 'ready' : unitPrep(firstUnit.id)

  return (
    <div className={cardClass(submitted)}>
      <div className="exercise-card-header">
        <span className="exercise-label">Learning Plan</span>
      </div>

      <h3 style={{ fontWeight: 600, marginBottom: '4px' }}>{plan.goal}</h3>
      <p style={{ margin: '0 0 12px', fontSize: 15, opacity: 'var(--faded)' }}>
        {plan.milestones.length} milestones, {unitCount} units
        {plan.level ? ` · starting from: ${plan.level}` : ''}
      </p>

      <div>
        {plan.milestones.map((m, index) => (
          <div
            key={m.id}
            style={{
              padding: '10px 12px',
              border: '1px solid var(--color-border)',
              borderRadius: '6px',
              marginBottom: '8px',
            }}
          >
            <div style={{ fontWeight: 500 }}>
              {index + 1}. {m.title}
            </div>
            {m.description && (
              <div style={{ fontSize: 15, opacity: 'var(--faded)', marginTop: '2px' }}>{m.description}</div>
            )}
            <ul style={{ margin: '8px 0 0', paddingLeft: '18px', fontSize: 15, opacity: 'var(--faded)' }}>
              {m.units.map(u => (
                <li key={u.id}>{u.title}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {!submitted && firstPrep === 'failed' && firstUnit && (
        <button className="btn-secondary" onClick={() => requestUnit(firstUnit.id)}>
          Try again
        </button>
      )}
      {!submitted && firstPrep !== 'failed' && (
        <button className="btn-primary" disabled={firstPrep !== 'ready'} onClick={() => onSubmit({ accepted: true })}>
          {firstPrep === 'ready' ? 'Start Learning' : 'Preparing your first unit'}
        </button>
      )}

      {accepted && <p className="submitted-label">Learning plan accepted</p>}
    </div>
  )
}

function requestOf(input: LearningPlanInput): PlanRequestInput {
  return {
    goal: input.goal ?? '',
    isDefault: input.isDefault === true,
    level: input.level ?? '',
    ...(input.goalOptionId && input.levelOptionId ? { goalOptionId: input.goalOptionId, levelOptionId: input.levelOptionId } : {}),
    brief: {
      ...(input.timeAvailable ? { timeAvailable: input.timeAvailable } : {}),
      ...(input.register ? { register: input.register } : {}),
      ...(input.prioritySituations?.length ? { prioritySituations: input.prioritySituations } : {}),
      ...(input.exclusions?.length ? { exclusions: input.exclusions } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
    },
  }
}
