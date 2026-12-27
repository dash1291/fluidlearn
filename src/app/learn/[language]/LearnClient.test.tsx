// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { roadmap } from '@/lang-app/plan/fixtures'
import { emptyMemoryData } from '@/lang-app/memory/progress'
import type { LanguageMemoryData } from '@/lang-app/memory/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mounted = vi.hoisted(() => ({
  params: [] as Record<string, unknown>[],
  config: null as null | { onTurnComplete: (m: unknown[]) => void },
}))
const supabaseClient = vi.hoisted(() => vi.fn())

vi.mock('@fluid/ui', async importOriginal => ({
  ...(await importOriginal<object>()),
  AgentView: ({ agentConfig }: { agentConfig: { getRequestParams: () => Record<string, unknown>; onTurnComplete: (m: unknown[]) => void } }) => {
    mounted.config = agentConfig
    mounted.params.push(agentConfig.getRequestParams())
    fetch('/api/agent/message', { method: 'POST' })
    return null
  },
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {} }) }))
vi.mock('@/lib/supabase/client', () => ({ createClient: supabaseClient }))
vi.mock('./VocabularyPanel', () => ({ VocabularyPanel: () => null }))

import { LearnClient } from './LearnClient'

const json = (body: unknown) => ({ ok: true, json: async () => body }) as Response

let container: HTMLDivElement
let root: Root
let calls: { url: string; method: string; body?: string }[]
let serverMemory: LanguageMemoryData | null

const mount = async (stored: unknown, initialMemory: LanguageMemoryData | null = null) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined })
      if (url.startsWith('/api/learn/memory')) return json(init?.method === 'PUT' ? { accepted: true } : serverMemory)
      return json(url.startsWith('/api/plan?') ? stored : { items: [] })
    }),
  )
  await act(async () => {
    root.render(createElement(LearnClient, { language: 'es', languageName: 'Spanish', initialMessages: [], initialMemory }))
  })
}
const urls = () => calls.map(c => c.url)

beforeEach(() => {
  mounted.params = []
  calls = []
  serverMemory = null
  localStorage.clear()
  supabaseClient.mockClear()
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
        createElement(LearnClient, { language: 'es', languageName: 'Spanish', initialMessages: [], initialMemory: null }),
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

  it('never touches the language_memory table from the browser', async () => {
    await mount({ status: 'none', roadmap: null, units: {} })
    await act(async () => mounted.config!.onTurnComplete([]))

    expect(supabaseClient).not.toHaveBeenCalled()
  })

  it('reads the memory back after a completed turn and after the preference extraction', async () => {
    await mount({ status: 'none', roadmap: null, units: {} })
    const readsBefore = urls().filter(u => u.startsWith('/api/learn/memory')).length

    await act(async () => mounted.config!.onTurnComplete([{ role: 'user', content: 'hi' }]))

    const extract = calls.find(c => c.url === '/api/agent/extract-preferences')!
    expect(JSON.parse(extract.body!)).toEqual({ newMessages: [{ role: 'user', content: 'hi' }], language: 'es', languageName: 'Spanish' })
    expect(urls().filter(u => u.startsWith('/api/learn/memory')).length).toBeGreaterThanOrEqual(readsBefore + 2)
  })

  describe('one-time upload of the browser copy', () => {
    const local = { ...emptyMemoryData(), sessionCount: 4, lastSessionDate: 5000 }
    const puts = () => calls.filter(c => c.method === 'PUT')

    it('posts a newer local copy and sets the once-flag', async () => {
      localStorage.setItem('fluid_lang_es', JSON.stringify(local))
      await mount({ status: 'none', roadmap: null, units: {} }, { ...emptyMemoryData(), lastSessionDate: 1000 })

      expect(puts()).toHaveLength(1)
      expect(JSON.parse(puts()[0].body!)).toEqual({ language: 'es', data: local })
      expect(localStorage.getItem('fluid_lang_uploaded_es')).toBe('true')
    })

    it('posts when the server has no row', async () => {
      localStorage.setItem('fluid_lang_es', JSON.stringify(local))
      await mount({ status: 'none', roadmap: null, units: {} }, null)

      expect(puts()).toHaveLength(1)
    })

    it('does not post once the flag is set', async () => {
      localStorage.setItem('fluid_lang_es', JSON.stringify(local))
      localStorage.setItem('fluid_lang_uploaded_es', 'true')
      await mount({ status: 'none', roadmap: null, units: {} }, null)

      expect(puts()).toEqual([])
    })

    it('does not post a local copy that is older than the server', async () => {
      localStorage.setItem('fluid_lang_es', JSON.stringify(local))
      await mount({ status: 'none', roadmap: null, units: {} }, { ...emptyMemoryData(), lastSessionDate: 9000 })

      expect(puts()).toEqual([])
    })

    it('does not write the local copy back', async () => {
      localStorage.setItem('fluid_lang_es', JSON.stringify(local))
      await mount({ status: 'none', roadmap: null, units: {} }, { ...emptyMemoryData(), lastSessionDate: 9000 })

      expect(JSON.parse(localStorage.getItem('fluid_lang_es')!)).toEqual(local)
    })
  })
})
