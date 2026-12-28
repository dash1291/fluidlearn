// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mounted = vi.hoisted(() => ({ params: [] as Record<string, unknown>[] }))
const storeConstructed = vi.hoisted(() => vi.fn())

vi.mock('@/lang-app/memory/store', () => ({
  LanguageMemoryStore: class {
    constructor() {
      storeConstructed()
    }
  },
}))

vi.mock('@fluid/ui', async importOriginal => ({
  ...(await importOriginal<object>()),
  AgentView: ({ agentConfig }: { agentConfig: { getRequestParams: () => Record<string, unknown> } }) => {
    mounted.params.push(agentConfig.getRequestParams())
    return null
  },
}))

import { PracticeClient } from './PracticeClient'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  mounted.params = []
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(() => act(() => root.unmount()))

it('sends no learner preferences with each message', async () => {
  await act(async () => {
    root.render(
      createElement(PracticeClient, {
        language: 'es',
        languageName: 'Spanish',
        sessionId: 's1',
        initialSize: 3,
        initialMessages: [],
        initialAnswered: 0,
        initialMemory: null,
        learnSummary: 'summary',
        material: 'material',
      }),
    )
  })

  expect(storeConstructed).not.toHaveBeenCalled()
  expect(mounted.params.length).toBeGreaterThan(0)
  expect(Object.keys(mounted.params[0]).sort()).toEqual(['language', 'languageName', 'learnSummary', 'material', 'sessionId'])
})
