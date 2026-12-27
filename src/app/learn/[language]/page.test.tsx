import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getUser, load } = vi.hoisted(() => ({ getUser: vi.fn(), load: vi.fn() }))

vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('notFound') } }))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }))
vi.mock('@/lang-app/learn/bootstrap', () => ({ loadLearnBootstrap: load }))
vi.mock('@/app/components/Footer', () => ({ Footer: () => null }))
vi.mock('./LearnHeader', () => ({ LearnHeader: () => null }))
vi.mock('./LearnClient', () => ({ LearnClient: () => null }))

import LearnPage from './page'
import { LearnClient } from './LearnClient'
import { LearnHeader } from './LearnHeader'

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

const render = async (practiceSession?: string) =>
  LearnPage({ params: Promise.resolve({ language: 'spanish' }), searchParams: Promise.resolve({ practiceSession }) })

describe('learn page', () => {
  beforeEach(() => {
    getUser.mockReset()
    load.mockReset()
  })

  it('passes the bootstrap to LearnClient and the header', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockResolvedValue({
      language: 'spanish', languageName: 'Spanish', initialMessages: [1], initialMemory: { a: 1 },
      initialExtractItems: [2], practiceHandoff: { sessionId: 's', areaCount: 1 }, practiceNudge: 'learn', initialTotalSeconds: 7,
    })
    const tree = await render()
    expect(load).toHaveBeenCalledWith(expect.anything(), 'u1', 'spanish', undefined)
    expect(find(tree, LearnClient)!.props).toEqual({
      language: 'spanish', languageName: 'Spanish', initialMessages: [1], initialMemory: { a: 1 },
      initialExtractItems: [2], practiceHandoff: { sessionId: 's', areaCount: 1 }, practiceNudge: 'learn', authenticated: true,
    })
    expect(find(tree, LearnHeader)!.props).toMatchObject({ active: 'learn', initialTotalSeconds: 7 })
  })

  it('passes a valid practiceSession to the loader', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    load.mockResolvedValue({
      language: 'spanish', languageName: 'Spanish', initialMessages: [], initialMemory: null,
      initialExtractItems: [], practiceHandoff: null, practiceNudge: null, initialTotalSeconds: 0,
    })
    await render('11111111-1111-4111-8111-111111111111')
    expect(load).toHaveBeenCalledWith(expect.anything(), 'u1', 'spanish', '11111111-1111-4111-8111-111111111111')
  })

  it('keeps the signed-out defaults without calling the loader', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const tree = await render()
    expect(load).not.toHaveBeenCalled()
    expect(find(tree, LearnClient)!.props).toEqual({
      language: 'spanish', languageName: 'Spanish', initialMessages: [], initialMemory: null,
      initialExtractItems: [], practiceHandoff: null, practiceNudge: null, authenticated: false,
    })
  })
})
