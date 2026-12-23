import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PlanDesignBanner } from './PlanDesignBanner'
import { roadmap } from '@/lang-app/plan/fixtures'

const render = (status: 'none' | 'designing' | 'roadmap' | 'failed', offer = null as typeof roadmap | null) =>
  renderToStaticMarkup(createElement(PlanDesignBanner, { status, offer, onRetry: () => {}, onStart: () => {} }))

describe('PlanDesignBanner', () => {
  it('says the plan is being designed', () => {
    expect(render('designing')).toContain('Your plan is being designed. This takes a few minutes. You can leave the app.')
  })

  it('offers Try again when the design failed', () => {
    const html = render('failed')

    expect(html).toContain('Plan design did not finish')
    expect(html).toContain('Try again')
  })

  it('shows the stored roadmap as a plan card once it is ready', () => {
    const html = render('roadmap', roadmap)

    expect(html).toContain('order food')
    expect(html).toContain('Greetings')
  })

  it('renders nothing when there is nothing to say', () => {
    expect(render('none')).toBe('')
  })
})
