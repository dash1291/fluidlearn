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

function fakeStore(): LanguageMemoryStore {
  let plan: LearningPlan | null = null
  return {
    getPlan: () => plan,
    setPlan: (designed: unknown) => {
      plan = designed as LearningPlan
    },
    setUnitDetail: () => {},
  } as unknown as LanguageMemoryStore
}

let container: HTMLDivElement
let root: Root
let design: PlanDesign
const persist = () => {}

let reload: () => void = () => {}
let persistFn: () => Promise<void> | void = persist

function Probe({ store }: { store: LanguageMemoryStore }) {
  design = usePlanDesign({ language: 'es', store, enabled: true, persist: persistFn, reload })
  return null
}

const mount = async (store: LanguageMemoryStore) => {
  await act(async () => {
    root.render(createElement(Probe, { store }))
  })
}

beforeEach(() => {
  reload = () => {}
  persistFn = persist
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

  it('is not ready for the chat before the first plan load resolves', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    await mount(fakeStore())

    expect(design.chatReady).toBe(false)
  })

  it('is ready for the chat when there is no design row', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'none', roadmap: null, units: {} })))
    await mount(fakeStore())

    expect(design.chatReady).toBe(true)
  })

  it('is ready for the chat when the roadmap is stored', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'roadmap', roadmap, units: {} })))
    await mount(fakeStore())

    expect(design.chatReady).toBe(true)
  })

  it('applies a stored roadmap to the store before the chat is ready', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'roadmap', roadmap, units: {} })))
    const store = fakeStore()
    await mount(store)

    expect(design.chatReady).toBe(true)
    expect(store.getPlan()).not.toBeNull()
  })

  it('holds the chat while the stored design is running and no plan is local', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'designing', roadmap: null, units: {} })))
    await mount(fakeStore())

    expect(design.status).toBe('designing')
    expect(design.chatReady).toBe(false)
  })

  it('does not hold the chat when a plan is already local', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ status: 'designing', roadmap: null, units: {} })))
    const store = fakeStore()
    store.setPlan(roadmap as never)
    await mount(store)

    expect(design.chatReady).toBe(true)
  })

  it('applies, saves, then reloads once when a held design finishes', async () => {
    let stored: { status: string; roadmap: unknown; units: object } = { status: 'designing', roadmap: null, units: {} }
    vi.stubGlobal('fetch', vi.fn(async () => json(stored)))
    const events: string[] = []
    const store = fakeStore()
    persistFn = async () => {
      events.push(`save:${store.getPlan() ? 'plan' : 'noplan'}`)
      await Promise.resolve()
      events.push('saved')
    }
    reload = () => events.push('reload')
    await mount(store)
    expect(events).toEqual([])

    stored = { status: 'roadmap', roadmap, units: {} }
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(events).toEqual(['save:plan', 'saved', 'reload'])
  })

  it('keeps the chat held and shows the failed state when a held design fails', async () => {
    let stored: { status: string; roadmap: unknown; units: object } = { status: 'designing', roadmap: null, units: {} }
    vi.stubGlobal('fetch', vi.fn(async () => json(stored)))
    await mount(fakeStore())
    stored = { status: 'failed', roadmap: null, units: {} }
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(design.status).toBe('failed')
    expect(design.chatReady).toBe(false)
  })

  it('does not offer the recovered card when a held design finishes', async () => {
    let stored: { status: string; roadmap: unknown; units: object } = { status: 'designing', roadmap: null, units: {} }
    vi.stubGlobal('fetch', vi.fn(async () => json(stored)))
    const offers: unknown[] = []
    const store = fakeStore()
    persistFn = async () => {
      await Promise.resolve()
    }
    reload = () => offers.push(design.offer)
    await mount(store)

    stored = { status: 'roadmap', roadmap, units: {} }
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(offers).toEqual([null])
    expect(design.offer).toBeNull()
  })

  it('reloads once and requests no unit before the reload after a failed design is retried', async () => {
    let stored: { status: string; roadmap: unknown; units: object } = { status: 'designing', roadmap: null, units: {} }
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
    const events: string[] = []
    reload = () => events.push(`reload:${posts.join(',')}`)
    await mount(fakeStore())
    stored = { status: 'failed', roadmap: null, units: {} }
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    await act(async () => design.retryRoadmap())

    expect(events).toEqual(['reload:/api/plan/roadmap'])
    expect(posts).toEqual(['/api/plan/roadmap'])
  })
})
