import { createElement, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, load, redirect } = vi.hoisted(() => ({ getUser: vi.fn(), load: vi.fn(), redirect: vi.fn() }))

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('notFound') },
  redirect: (to: string) => { redirect(to); throw new Error('redirect') },
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lang-app/practice/bootstrap', () => ({ loadPracticeBootstrap: load }))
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
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockReset()
    redirect.mockReset()
  })

  it('shows a message and a link back to Learn when the bootstrap is empty', async () => {
    load.mockResolvedValue({ empty: true, initialTotalSeconds: 0 })

    const html = await render()

    expect(html).toContain('Nothing to practise yet. Keep learning and come back.')
    expect(html).toContain('href="/learn/kannada"')
    expect(html).not.toContain('client')
  })

  it('renders PracticeClient with the size of a 3-item session', async () => {
    load.mockResolvedValue({
      sessionId: 's1', language: 'kannada', languageName: 'Kannada', initialSize: 3, initialMessages: [],
      initialAnswered: 0, initialMemory: null, learnSummary: null, material: 'm', initialTotalSeconds: 0,
    })

    expect(await render()).toContain('data-size="3"')
  })

  it('redirects to login when signed out or unauthenticated', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    await expect(render()).rejects.toThrow('redirect')
    expect(redirect).toHaveBeenCalledWith('/login?next=%2Flearn%2Fkannada%2Fpractice')
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('redirect')
    expect(load).toHaveBeenCalledTimes(1)
  })
})
