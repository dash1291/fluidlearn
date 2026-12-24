'use client'

import { LearningPlanCard } from '@/lang-app/tools/components/LearningPlanCard'
import type { DesignedPlan } from '@/lang-app/memory/types'
import type { PlanDesignState } from '@/lang-app/plan/designRun'

export function planCardIds(messages: unknown[]): string[] {
  return messages.flatMap(m => {
    const { role, content } = (m ?? {}) as { role?: string; content?: unknown }
    if (role !== 'assistant' || !Array.isArray(content)) return []
    return content
      .filter(b => b?.type === 'toolCall' && b.name === 'set_learning_plan')
      .map(b => String(b.id))
  })
}

interface Props {
  hasCard: boolean
  status: PlanDesignState['status']
  offer: DesignedPlan | null
  onRetry: () => void
  onStart: () => void
}

export function PlanDesignBanner({ hasCard, status, offer, onRetry, onStart }: Props) {
  if (hasCard) return null
  if (status === 'designing') {
    return (
      <div className="learn-nudge">
        <span>Your plan is being designed. This takes a few minutes. You can leave the app.</span>
      </div>
    )
  }
  if (status === 'failed') {
    return (
      <div className="learn-nudge">
        <span>Plan design did not finish</span>
        <button className="btn-secondary" onClick={onRetry}>
          Try again
        </button>
      </div>
    )
  }
  if (offer) {
    return (
      <div className="learn-nudge learn-nudge-plan">
        <LearningPlanCard
          input={{ goal: offer.goal, level: offer.level, milestones: offer.milestones }}
          submitted={false}
          onSubmit={onStart}
        />
      </div>
    )
  }
  return null
}
