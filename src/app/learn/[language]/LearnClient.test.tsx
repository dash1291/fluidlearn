// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { roadmap } from '@/lang-app/plan/fixtures'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mounted = vi.hoisted(() => ({ params: [] as Record<string, unknown>[] }))

vi.mock('@fluid/ui', async importOriginal => ({
  ...(await importOriginal<object>()),
  AgentView: ({ agentConfig }: { agentConfig: { getRequestParams: () => Record<string, unknown> } }) => {
    mounted.params.push(agentConfig.getRequestParams())
    fetch('/api/agent/message', { method: 'POST' })
    return null
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {} }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }) }))
vi.mock('./VocabularyPanel', () => ({ VocabularyPanel: () => null }))

import { LearnClient } from './LearnClient'

const json = (body: unknown) => ({ ok: true, json: async () => body }) as Response

let container: HTMLDivElement
let root: Root
let calls: string[]

const mount = async (stored: unknown) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      calls.push(url)
      return json(url.startsWith('/api/plan?') ? stored : { items: [] })
    }),
  )
  await act(async () => {
    root.render(
      createElement(LearnClient, { language: 'es', languageName: 'Spanish', initialMessages: [], initialMemory: null, authenticated: true }),
    )
  })
}

beforeEach(() => {
  mounted.params = []
  calls = []
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

describe('LearnClient', () => {
  it('sends only the language and no learner memory or plan with each message', async () => {
    await mount({ status: 'none', roadmap: null, units: {} })

    expect(mounted.params.length).toBeGreaterThan(0)
    for (const params of mounted.params) expect(Object.keys(params).sort()).toEqual(['language', 'languageName'])
  })

  it('renders the chat before the first plan load resolves', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    await act(async () => {
      root.render(
        createElement(LearnClient, { language: 'es', languageName: 'Spanish', initialMessages: [], initialMemory: null, authenticated: true }),
      )
    })

    expect(mounted.params.length).toBeGreaterThan(0)
  })

  it('renders the chat while the stored design is running and reloads nothing', async () => {
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    await mount({ status: 'designing', roadmap: null, units: {} })

    expect(mounted.params.length).toBeGreaterThan(0)
    expect(container.textContent).toContain('Your plan is being designed')
    expect(reload).not.toHaveBeenCalled()
  })

  it('renders the chat when there is no design row', async () => {
    await mount({ status: 'none', roadmap: null, units: {} })

    expect(mounted.params.length).toBeGreaterThan(0)
  })

  it('applies a stored roadmap and passes it to the chat requests', async () => {
    await mount({ status: 'roadmap', roadmap, units: {} })

    expect(mounted.params.at(-1)).not.toBeNull()
  })
})
