// @vitest-environment happy-dom
import { createElement, act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePlanDesign, type PlanDesign } from './usePlanDesign'
import type { LanguageMemoryStore } from '@/lang-app/memory/store'
import type { LearningPlan } from '@/lang-app/memory/types'
import { roadmap } from '@/lang-app/plan/fixtures'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response

function fakeStore(): LanguageMemoryStore & { setPlan(p: unknown): void } {
  let plan: LearningPlan | null = null
  return {
    getPlan: () => plan,
    setPlan: (designed: unknown) => {
      plan = designed as LearningPlan
    },
    setUnitDetail: () => {},
  } as unknown as LanguageMemoryStore & { setPlan(p: unknown): void }
}

let container: HTMLDivElement
let root: Root
let design: PlanDesign
const refreshMemory = vi.fn(async () => {})

let initialMessages: unknown[] = []

function Probe({ store }: { store: LanguageMemoryStore }) {
  design = usePlanDesign({ language: 'es', store, refreshMemory, initialMessages })
  return null
}

const mount = async (store: LanguageMemoryStore) => {
  await act(async () => {
    root.render(createElement(Probe, { store }))
  })
}

beforeEach(() => {
  refreshMemory.mockClear()
  initialMessages = []
  container = document.createElement('div')
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

describe('usePlanDesign', () => {
  it('requests the first unit after a successful roadmap retry', async () => {
    let stored: { status: string; roadmap: unknown; units: object } = { status: 'failed', roadmap: null, units: {} }
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts.push(url)
          if (url === '/api/plan/roadmap') stored = { status: 'roadmap', roadmap, units: {} }
          return json({})
        }
        return json(stored)
      }),
    )
    const store = fakeStore()
    store.setPlan(roadmap as never)
    await mount(store)
    expect(posts).toEqual([])

    await act(async () => design.retryRoadmap())

    expect(posts).toEqual(['/api/plan/roadmap', '/api/plan/unit'])
  })

  it('shows a unit as failed when its request rejects before the server wrote a row', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') throw new Error('offline')
        return json({ status: 'roadmap', roadmap, units: {} })
      }),
    )
    await mount(fakeStore())

    expect(design.unitPrep('m1u1')).toBe('failed')
  })

  it('shows a unit as failed when its request returns a non-OK response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') return json({}, false)
        return json({ status: 'roadmap', roadmap, units: {} })
      }),
    )
    await mount(fakeStore())
    await act(async () => design.requestUnit('m1u2'))

    expect(design.unitPrep('m1u2')).toBe('failed')
  })

  it('refreshes the memory after a plan load and writes nothing itself', async () => {
    const fetchMock = vi.fn(async () => json({ status: 'roadmap', roadmap, units: {} }))
    vi.stubGlobal('fetch', fetchMock)
    const store = fakeStore()
    await mount(store)

    expect(refreshMemory).toHaveBeenCalled()
    expect(store.getPlan()).toBeNull()
    const writes = (fetchMock.mock.calls as unknown as [string, RequestInit?][]).filter(
      ([url, init]) => init?.method === 'PUT' || url.includes('language_memory'),
    )
    expect(writes).toEqual([])
  })

  describe('startRoadmap', () => {
    const request = { goal: 'order food', isDefault: false, level: 'beginner', brief: { notes: 'n' } }
    const stubPlanFetch = (initial: () => object) => {
      let started = false
      const stored = () => (started ? { status: 'designing', roadmap: null, units: {} } : initial())
      const posts: { url: string; body: Record<string, unknown> }[] = []
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init?: RequestInit) => {
          if (init?.method === 'POST') {
            posts.push({ url, body: JSON.parse(init.body as string) })
            if (url === '/api/plan/roadmap') started = true
            return json({})
          }
          return json(stored())
        }),
      )
      return posts
    }

    it('posts the request without learner context once, however often it is called', async () => {
      const posts = stubPlanFetch(() => ({ status: 'none', roadmap: null, units: {} }))
      await mount(fakeStore())

      await act(async () => {
        design.startRoadmap(request)
        design.startRoadmap(request)
      })

      expect(posts).toEqual([{ url: '/api/plan/roadmap', body: { language: 'es', request } }])
    })

    it('shows the design as running while the request is out', async () => {
      stubPlanFetch(() => ({ status: 'none', roadmap: null, units: {} }))
      await mount(fakeStore())

      await act(async () => design.startRoadmap(request))

      expect(design.roadmapState).toBe('designing')
    })

    it('refreshes the memory and requests the first unit when polling finds it', async () => {
      vi.useFakeTimers()
      let stored: object = { status: 'designing', roadmap: null, units: {} }
      const posts = stubPlanFetch(() => stored)
      const store = fakeStore()
      await mount(store)
      expect(posts).toEqual([])

      stored = { status: 'roadmap', roadmap, units: {} }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000)
      })
      vi.useRealTimers()

      expect(refreshMemory).toHaveBeenCalled()
      expect(posts.map(p => p.url)).toEqual(['/api/plan/unit'])
      expect(posts[0].body).toEqual({ language: 'es', unitId: 'm1u1' })
    })

    it('does not know the state before the first plan load resolves', async () => {
      vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
      await mount(fakeStore())

      expect(design.roadmapState).toBe('unknown')
    })
  })

  describe('isLatestPlanCard', () => {
    const callMessage = (id: string) => ({ role: 'assistant', content: [{ type: 'toolCall', id, name: 'set_learning_plan', arguments: {} }] })

    it('is true only for the last saved card and for a card that is not saved yet', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'none', roadmap: null, units: {} })))
      initialMessages = [callMessage('a'), callMessage('b')]
      await mount(fakeStore())

      expect(design.isLatestPlanCard('a')).toBe(false)
      expect(design.isLatestPlanCard('b')).toBe(true)
      expect(design.isLatestPlanCard('live')).toBe(true)
    })
  })
})
