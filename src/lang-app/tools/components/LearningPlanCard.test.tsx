import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LearningPlanCard } from './LearningPlanCard'
import { PlanDesignProvider } from './planDesign'
import type { PlanDesignActions, StoredPlanView, UnitPrep } from './planDesign'
import { detail, roadmap } from '@/lang-app/plan/fixtures'

const actions = (prep: UnitPrep, stored: StoredPlanView | null = null, extra: Partial<PlanDesignActions> = {}): PlanDesignActions => ({
  roadmapState: 'none',
  isLatestPlanCard: () => false,
  startRoadmap: () => {},
  storedPlan: () => stored,
  unitPrep: () => prep,
  requestUnit: () => {},
  retryRoadmap: () => {},
  reloadPlan: () => {},
  ...extra,
})

const render = (input: object, prep: UnitPrep, submitted = false, stored: StoredPlanView | null = null, result?: { accepted?: boolean; skipped?: boolean }, extra: Partial<PlanDesignActions> = {}) =>
  renderToStaticMarkup(
    createElement(PlanDesignProvider, {
      value: actions(prep, stored, extra),
      children: createElement(LearningPlanCard, { input, submitted, result, onSubmit: () => {} }),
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

  it('shows Learning plan accepted on a submitted plan whose result is accepted', () => {
    const html = render(roadmap, 'ready', true, null, { accepted: true })

    expect(html).toContain('Greetings')
    expect(html).toContain('Learning plan accepted')
    expect(html).not.toContain('<button')
  })

  it('shows the roadmap with no button and no acceptance label on a skipped plan', () => {
    const html = render(roadmap, 'ready', true, null, { skipped: true })

    expect(html).toContain('Greetings')
    expect(html).not.toContain('Learning plan accepted')
    expect(html).not.toContain('<button')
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

  describe('replayed from history', () => {
    const replayed = { goal: 'Travel', level: 'beginner' }
    const stored: StoredPlanView = { goal: 'Get by on a trip: ordering, directions', level: 'complete beginner', milestones: roadmap.milestones }
    const withDetail: StoredPlanView = {
      ...stored,
      milestones: [{ ...roadmap.milestones[0], units: roadmap.milestones[0].units.map(u => ({ ...u, detail })) }],
    }

    it('shows the stored roadmap under the plan goal, not the request label', () => {
      const html = render(replayed, 'preparing', false, stored)

      expect(html).toContain('Get by on a trip: ordering, directions')
      expect(html).toContain('1 milestones, 2 units')
      expect(html).toContain('starting from: complete beginner')
      expect(html).toContain('Basics')
      expect(html).toContain('Greetings')
      expect(html).toContain('Ordering')
      expect(html).not.toContain('Travel')
      expect(html).not.toContain('Continue')
    })

    it('disables Start while the first unit detail is missing', () => {
      const html = render(replayed, 'preparing', false, stored)

      expect(html).toContain('Preparing your first unit')
      expect(html).toMatch(/<button[^>]*disabled/)
    })

    it('offers Start Learning once the first unit detail is stored', () => {
      const html = render(replayed, 'ready', false, withDetail)

      expect(html).toContain('Start Learning')
      expect(html).not.toMatch(/<button[^>]*disabled/)
    })

    it('shows the roadmap and Learning plan accepted, with no button, once accepted', () => {
      const html = render(replayed, 'ready', true, stored, { accepted: true })

      expect(html).toContain('Greetings')
      expect(html).toContain('Learning plan accepted')
      expect(html).not.toContain('<button')
    })

    it('shows the roadmap with no button and no acceptance label when skipped', () => {
      const html = render(replayed, 'ready', true, stored, { skipped: true })

      expect(html).toContain('Greetings')
      expect(html).not.toContain('Learning plan accepted')
      expect(html).not.toContain('<button')
    })

    it('shows the goal with no button and no acceptance label when skipped and no plan is stored', () => {
      const html = render(replayed, 'ready', true, null, { skipped: true })

      expect(html).toContain('Travel')
      expect(html).not.toContain('Learning plan accepted')
      expect(html).not.toContain('<button')
    })

    it('shows the goal and level, no Continue and no roadmap, when no plan is stored and no design is known', () => {
      const html = render(replayed, 'ready', false, null)

      expect(html).toContain('Travel')
      expect(html).toContain('starting from: beginner')
      expect(html).not.toContain('Continue')
      expect(html).not.toContain('Greetings')
    })

    it('shows the designing text under the learner goal and level while a design runs', () => {
      const html = render(replayed, 'ready', false, null, undefined, { roadmapState: 'designing' })

      expect(html).toContain('Travel')
      expect(html).toContain('starting from: beginner')
      expect(html).toContain('Your plan is being designed. This takes a few minutes. You can leave the app.')
      expect(html).not.toContain('<button')
    })

    it('shows the option labels the learner picked while the design runs', () => {
      const html = render({ ...replayed, goalOptionId: 'family-and-friends', levelOptionId: 'few-words' }, 'ready', false, null, undefined, { roadmapState: 'designing' })

      expect(html).toContain('Family and friends')
      expect(html).toContain('starting from: Know a few words')
      expect(html).not.toContain('Travel')
    })

    it('shows Try again when the design failed', () => {
      const html = render(replayed, 'ready', false, null, undefined, { roadmapState: 'failed' })

      expect(html).toContain('Plan design did not finish')
      expect(html).toContain('Try again')
    })

    it('shows the roadmap, not the designing text, once a plan is stored', () => {
      const html = render(replayed, 'ready', false, stored, undefined, { roadmapState: 'designing' })

      expect(html).toContain('Greetings')
      expect(html).not.toContain('Your plan is being designed')
    })
  })
})
