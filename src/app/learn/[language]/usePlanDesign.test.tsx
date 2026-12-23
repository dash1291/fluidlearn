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

function Probe({ store }: { store: LanguageMemoryStore }) {
  design = usePlanDesign({ language: 'es', store, enabled: true, persist })
  return null
}

const mount = async (store: LanguageMemoryStore) => {
  await act(async () => {
    root.render(createElement(Probe, { store }))
  })
}

beforeEach(() => {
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
    await mount(fakeStore())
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
})
