// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { roadmap } from '@/lang-app/plan/fixtures'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mounted = vi.hoisted(() => ({ plans: [] as unknown[] }))

vi.mock('@fluid/ui', async importOriginal => ({
  ...(await importOriginal<object>()),
  AgentView: ({ agentConfig }: { agentConfig: { getRequestParams: () => { plan: unknown } } }) => {
    mounted.plans.push(agentConfig.getRequestParams().plan)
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
  mounted.plans = []
  calls = []
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

describe('LearnClient', () => {
  it('does not render the chat before the first plan load resolves', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    await act(async () => {
      root.render(
        createElement(LearnClient, { language: 'es', languageName: 'Spanish', initialMessages: [], initialMemory: null, authenticated: true }),
      )
    })

    expect(mounted.plans).toEqual([])
  })

  it('holds the chat and sends no message while the stored design is running', async () => {
    await mount({ status: 'designing', roadmap: null, units: {} })

    expect(mounted.plans).toEqual([])
    expect(calls).not.toContain('/api/agent/message')
  })

  it('renders the chat when there is no design row', async () => {
    await mount({ status: 'none', roadmap: null, units: {} })

    expect(mounted.plans.length).toBe(1)
  })

  it('applies a stored roadmap before the chat renders', async () => {
    await mount({ status: 'roadmap', roadmap, units: {} })

    expect(mounted.plans.length).toBe(1)
    expect(mounted.plans[0]).not.toBeNull()
  })
})
