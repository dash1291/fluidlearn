'use client'

import { LearningPlanCard } from '@/lang-app/tools/components/LearningPlanCard'
import type { DesignedPlan } from '@/lang-app/memory/types'
import type { PlanDesignState } from '@/lang-app/plan/designRun'

export function hasPlanCard(messages: unknown[]): boolean {
  return messages.some(m => {
    const { role, content } = (m ?? {}) as { role?: string; content?: unknown }
    return (
      role === 'assistant' &&
      Array.isArray(content) &&
      content.some(b => b?.type === 'toolCall' && b.name === 'set_learning_plan')
    )
  })
}

interface Props {
  conversation: unknown[]
  status: PlanDesignState['status']
  offer: DesignedPlan | null
  onRetry: () => void
  onStart: () => void
}

export function PlanDesignBanner({ conversation, status, offer, onRetry, onStart }: Props) {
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
  if (offer && !hasPlanCard(conversation)) {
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
