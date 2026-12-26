import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const resolved = vi.hoisted(() => ({ value: null as unknown }))

vi.mock('next/navigation', () => ({ notFound: vi.fn(), redirect: vi.fn() }))
vi.mock('@/lang-app/config', () => ({ getLanguage: () => ({ code: 'kannada', name: 'Kannada', flag: 'K' }) }))
vi.mock('@/lang-app/practice/resolve', () => ({ resolvePracticeSession: async () => resolved.value }))
vi.mock('@/lang-app/practice/compactions', () => ({
  createSupabaseCompactionStore: () => ({ listForLanguage: async () => [] }),
}))
vi.mock('@/lang-app/practice/material', () => ({ practiceMaterial: () => 'material' }))
vi.mock('@/lang-app/practice/learnSummary', () => ({ learnSummaryFrom: () => null }))
vi.mock('@/lib/supabase/server', () => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: null }) }
  return {
    createClient: async () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
      from: () => query,
    }),
  }
})
vi.mock('@/app/components/Footer', () => ({ Footer: () => null }))
vi.mock('../LearnHeader', () => ({ LearnHeader: () => createElement('header') }))
vi.mock('./PracticeClient', () => ({
  PracticeClient: (props: { initialSize: number }) => createElement('div', { 'data-size': props.initialSize }, 'client'),
}))

import PracticePage from './page'

const render = async () =>
  renderToStaticMarkup((await PracticePage({ params: Promise.resolve({ language: 'kannada' }) })) as ReactElement)

describe('PracticePage', () => {
  beforeEach(() => {
    resolved.value = null
  })

  it('shows a message and a link back to Learn when there is nothing to practise', async () => {
    resolved.value = { status: 'empty' }

    const html = await render()

    expect(html).toContain('Nothing to practise yet. Keep learning and come back.')
    expect(html).toContain('href="/learn/kannada"')
    expect(html).not.toContain('client')
  })

  it('renders PracticeClient with the size of a 3-item session', async () => {
    resolved.value = {
      status: 'ready',
      resumed: false,
      session: { id: 's1', items: [{}, {}, {}], messages: [], results: [] },
    }

    const html = await render()

    expect(html).toContain('data-size="3"')
  })
})
