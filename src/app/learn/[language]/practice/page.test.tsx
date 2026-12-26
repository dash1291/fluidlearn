import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, load, redirect } = vi.hoisted(() => ({ getUser: vi.fn(), load: vi.fn(), redirect: vi.fn() }))

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('notFound') },
  redirect: (to: string) => { redirect(to); throw new Error('redirect') },
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lang-app/practice/bootstrap', () => ({ loadPracticeBootstrap: load }))
vi.mock('@/app/components/Footer', () => ({ Footer: () => null }))
vi.mock('../LearnHeader', () => ({ LearnHeader: () => null }))
vi.mock('./PracticeClient', () => ({ PracticeClient: () => null }))

import PracticePage from './page'
import { PracticeClient } from './PracticeClient'

function find(node: ReactNode, type: unknown): ReactElement | null {
  if (!isValidElement(node)) return null
  const el = node as ReactElement<{ children?: ReactNode }>
  if (el.type === type) return el
  const kids = Array.isArray(el.props.children) ? el.props.children : [el.props.children]
  for (const k of kids) {
    const hit = find(k, type)
    if (hit) return hit
  }
  return null
}

const render = () => PracticePage({ params: Promise.resolve({ language: 'spanish' }) })

describe('practice page', () => {
  beforeEach(() => {
    getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockReset()
    redirect.mockReset()
  })

  it('passes the bootstrap to PracticeClient', async () => {
    load.mockResolvedValue({
      sessionId: 's1', language: 'spanish', languageName: 'Spanish', initialSize: 10, initialMessages: [1],
      initialAnswered: 3, initialMemory: null, learnSummary: 'x', material: 'm', initialTotalSeconds: 5,
    })
    const el = find(await render(), PracticeClient)!
    expect(el.key).toBe('s1')
    expect(el.props).toEqual({
      language: 'spanish', languageName: 'Spanish', sessionId: 's1', initialSize: 10, initialMessages: [1],
      initialAnswered: 3, initialMemory: null, learnSummary: 'x', material: 'm',
    })
  })

  it('redirects to login when signed out or unauthenticated', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    await expect(render()).rejects.toThrow('redirect')
    expect(redirect).toHaveBeenCalledWith('/login?next=%2Flearn%2Fspanish%2Fpractice')
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('redirect')
    expect(load).toHaveBeenCalledTimes(1)
  })
})
