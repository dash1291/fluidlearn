// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlanDesign } from './usePlanDesign'
import { LearningPlanCard } from '@/lang-app/tools/components/LearningPlanCard'
import { PlanDesignProvider } from '@/lang-app/tools/components/planDesign'
import type { LanguageMemoryStore } from '@/lang-app/memory/store'
import type { LearningPlan } from '@/lang-app/memory/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const json = (body: unknown) => ({ ok: true, json: async () => body }) as Response
const none = { status: 'none', roadmap: null, units: {} }
const request = { goal: 'Travel', level: 'beginner', isDefault: false }
const callMessage = (id: string) => ({ role: 'assistant', content: [{ type: 'toolCall', id, name: 'set_learning_plan', arguments: {} }] })

function fakeStore(): LanguageMemoryStore {
  const plan: LearningPlan | null = null
  return { getPlan: () => plan, setPlan: () => {}, setUnitDetail: () => {} } as unknown as LanguageMemoryStore
}

interface CardSpec {
  id: string
  submitted?: boolean
  result?: { accepted?: boolean; skipped?: boolean }
}

function Harness({ store, cards, saved }: { store: LanguageMemoryStore; cards: CardSpec[]; saved: unknown[] }) {
  const design = usePlanDesign({ language: 'es', store, enabled: true, persist: () => {}, initialMessages: saved, getMemoryContext: () => 'ctx' })
  return createElement(
    PlanDesignProvider,
    { value: design, children: undefined as never },
    ...cards.map(c =>
      createElement(LearningPlanCard, { key: c.id, toolCallId: c.id, input: request, submitted: !!c.submitted, result: c.result, onSubmit: () => {} }),
    ),
  )
}

let container: HTMLDivElement
let root: Root
let posts: string[]
let resolveFirstLoad: (() => void) | null

const stubFetch = (planResponse: object, gateFirstLoad = false) => {
  let gate: Promise<void> | null = gateFirstLoad ? new Promise(r => (resolveFirstLoad = r)) : null
  let stored = planResponse
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(url)
        stored = { status: 'designing', roadmap: null, units: {} }
        return json({})
      }
      if (gate) {
        const g = gate
        gate = null
        await g
      }
      return json(stored)
    }),
  )
}

const render = (cards: CardSpec[], saved: unknown[] = cards.map(c => callMessage(c.id)), store = fakeStore()) =>
  act(async () => {
    root.render(createElement(Harness, { store, cards, saved }))
  })

beforeEach(() => {
  posts = []
  resolveFirstLoad = null
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

describe('plan card starting the design', () => {
  it('starts the design once for the latest unsubmitted card when there is no design row', async () => {
    stubFetch(none)

    await render([{ id: 'c1' }])

    expect(posts).toEqual(['/api/plan/roadmap'])
  })

  it('does not start a second design from a remount of the same card', async () => {
    stubFetch(none)
    const store = fakeStore()
    await render([{ id: 'c1' }], undefined, store)
    await act(async () => root.render(null))
    await render([{ id: 'c1' }], undefined, store)

    expect(posts).toEqual(['/api/plan/roadmap'])
  })

  it('starts nothing from an earlier card when a later card exists', async () => {
    stubFetch(none)

    await render([{ id: 'c1' }, { id: 'c2' }])

    expect(posts).toEqual(['/api/plan/roadmap'])
    expect(container.textContent).toContain('Your plan is being designed')
  })

  it('starts nothing for a skipped card', async () => {
    stubFetch(none)

    await render([{ id: 'c1', submitted: true, result: { skipped: true } }])

    expect(posts).toEqual([])
  })

  it('starts nothing for an accepted card', async () => {
    stubFetch(none)

    await render([{ id: 'c1', submitted: true, result: { accepted: true } }])

    expect(posts).toEqual([])
  })

  it('starts nothing before the first plan load resolves, and nothing if a design is found running', async () => {
    stubFetch({ status: 'designing', roadmap: null, units: {} }, true)

    await render([{ id: 'c1' }])
    expect(posts).toEqual([])

    await act(async () => resolveFirstLoad?.())

    expect(posts).toEqual([])
    expect(container.textContent).toContain('Your plan is being designed')
  })

  it('starts nothing when the stored design is already done', async () => {
    stubFetch({ status: 'failed', roadmap: null, units: {} })

    await render([{ id: 'c1' }])

    expect(posts).toEqual([])
    expect(container.textContent).toContain('Try again')
  })
})
