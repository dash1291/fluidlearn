import { describe, expect, it } from 'vitest'
import { STALE_AFTER_MS, createMemoryDesignStore, effectiveStatus } from './designStore'

describe('effectiveStatus', () => {
  it('reads a designing row older than six minutes as failed', () => {
    expect(effectiveStatus({ status: 'designing', startedAt: 0 }, 6 * 60 * 1000 + 1)).toBe('failed')
  })

  it('reads a fresh designing row as designing', () => {
    expect(effectiveStatus({ status: 'designing', startedAt: 0 }, 6 * 60 * 1000)).toBe('designing')
  })

  it('leaves ready and failed rows alone however old they are', () => {
    expect(effectiveStatus({ status: 'ready', startedAt: 0 }, 10 * STALE_AFTER_MS)).toBe('ready')
    expect(effectiveStatus({ status: 'failed', startedAt: 0 }, 1)).toBe('failed')
  })
})

describe('claimUnit', () => {
  it('lets a second caller lose while the unit is designing', async () => {
    const store = createMemoryDesignStore()
    expect(await store.claimUnit('u', 'kannada', 'm1u1', 0)).toBe(true)
    expect(await store.claimUnit('u', 'kannada', 'm1u1', 1000)).toBe(false)
  })

  it('lets exactly one caller re-claim a failed unit', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', 0)
    await store.failUnit('u', 'kannada', 'm1u1')
    const results = await Promise.all([
      store.claimUnit('u', 'kannada', 'm1u1', 1000),
      store.claimUnit('u', 'kannada', 'm1u1', 1000),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
  })

  it('lets exactly one caller re-claim a stale designing unit', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', 0)
    const later = STALE_AFTER_MS + 1
    const results = await Promise.all([
      store.claimUnit('u', 'kannada', 'm1u1', later),
      store.claimUnit('u', 'kannada', 'm1u1', later),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
  })

  it('never re-claims a ready unit', async () => {
    const store = createMemoryDesignStore()
    await store.claimUnit('u', 'kannada', 'm1u1', 0)
    await store.saveUnit('u', 'kannada', 'm1u1', { goalPhrases: [], grammar: [], vocabulary: [], productionTasks: [], dialogue: [], exerciseProgression: [], pitfalls: [], uncertainties: [] })
    expect(await store.claimUnit('u', 'kannada', 'm1u1', 10 * STALE_AFTER_MS)).toBe(false)
  })
})
