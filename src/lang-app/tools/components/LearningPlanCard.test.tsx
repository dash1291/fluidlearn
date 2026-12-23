import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LearningPlanCard } from './LearningPlanCard'
import { PlanDesignProvider } from './planDesign'
import type { PlanDesignActions, UnitPrep } from './planDesign'
import { roadmap } from '@/lang-app/plan/fixtures'

const actions = (prep: UnitPrep): PlanDesignActions => ({ unitPrep: () => prep, requestUnit: () => {}, retryRoadmap: () => {} })

const render = (input: object, prep: UnitPrep, submitted = false) =>
  renderToStaticMarkup(
    createElement(PlanDesignProvider, {
      value: actions(prep),
      children: createElement(LearningPlanCard, { input, submitted, onSubmit: () => {} }),
    }),
  )

describe('LearningPlanCard', () => {
  it('disables Start while the first unit detail is missing', () => {
    const html = render(roadmap, 'preparing')

    expect(html).toContain('Preparing your first unit')
    expect(html).toMatch(/<button[^>]*disabled/)
    expect(html).not.toContain('Start Learning')
  })

  it('enables Start once the first unit is ready', () => {
    const html = render(roadmap, 'ready')

    expect(html).toContain('Start Learning')
    expect(html).not.toMatch(/<button[^>]*disabled/)
  })

  it('offers Try again when the first unit failed', () => {
    const html = render(roadmap, 'failed')

    expect(html).toContain('Try again')
    expect(html).not.toContain('Start Learning')
  })

  it('shows the failed state for a plan whose design failed', () => {
    const html = render({ goal: 'order food', level: 'beginner', designFailed: true }, 'ready')

    expect(html).toContain('Plan design did not finish')
    expect(html).toContain('Try again')
  })

  it('shows Preparing your next unit on a progress update until the unit is ready', () => {
    const html = render({ completedUnitId: 'm1u1', nextUnitId: 'm1u2' }, 'preparing')

    expect(html).toContain('Preparing your next unit')
  })

  it('offers Try again on a progress update when the next unit failed', () => {
    const html = render({ completedUnitId: 'm1u1', nextUnitId: 'm1u2' }, 'failed')

    expect(html).toContain('Try again')
    expect(html).not.toContain('Preparing your next unit')
  })
})
