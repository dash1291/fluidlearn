import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLanguageMemory, readLanguageMemory, serialMemoryWriter, updateLanguageMemory } from './server'
import { emptyMemoryData } from './progress'
import { activeLearner } from './contextFixtures'

function fakeClient(result: { data: unknown; error?: unknown }) {
  const calls: [string, ...unknown[]][] = []
  const chain = {
    select: (c: string) => (calls.push(['select', c]), chain),
    eq: (k: string, v: unknown) => (calls.push(['eq', k, v]), chain),
    maybeSingle: vi.fn(async () => result),
  }
  const from = vi.fn((t: string) => (calls.push(['from', t]), chain))
  return { client: { from } as unknown as SupabaseClient, calls, chain }
}

describe('loadLanguageMemory', () => {
  it('reads the data column of the learner row for the language', async () => {
    const { client, calls, chain } = fakeClient({ data: { data: activeLearner } })
    expect(await loadLanguageMemory(client, 'u1', 'ta')).toEqual(activeLearner)
    expect(calls).toEqual([['from', 'language_memory'], ['select', 'data'], ['eq', 'user_id', 'u1'], ['eq', 'language', 'ta']])
    expect(chain.maybeSingle).toHaveBeenCalledOnce()
  })

  it('is null when there is no row', async () => {
    expect(await loadLanguageMemory(fakeClient({ data: null }).client, 'u1', 'ta')).toBeNull()
  })

  it('is null on a query error, as the Learn and Practice pages treat it', async () => {
    expect(await loadLanguageMemory(fakeClient({ data: null, error: { message: 'boom' } }).client, 'u1', 'ta')).toBeNull()
  })
})

function writeClient(row: unknown, upsertError: unknown = null) {
  const upsert = vi.fn(async (..._a: unknown[]) => ({ error: upsertError }))
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: row === undefined ? null : { data: row } }),
    upsert,
  }
  return { client: { from: () => chain } as unknown as SupabaseClient, upsert }
}

describe('readLanguageMemory', () => {
  it('throws on a query error instead of reporting a missing row', async () => {
    await expect(readLanguageMemory(fakeClient({ data: null, error: { message: 'boom' } }).client, 'u1', 'ta')).rejects.toThrow('boom')
  })
})

describe('updateLanguageMemory', () => {
  it('reads the row, applies the change and upserts on user_id,language', async () => {
    const { client, upsert } = writeClient(activeLearner)
    const out = await updateLanguageMemory(client, 'u1', 'ta', d => ({ ...d, userPreferences: 'p' }))
    expect(out.userPreferences).toBe('p')
    expect(upsert).toHaveBeenCalledWith(
      { user_id: 'u1', language: 'ta', data: { ...activeLearner, userPreferences: 'p' } },
      { onConflict: 'user_id,language' },
    )
  })

  it('starts from the empty blob when there is no row', async () => {
    const { client, upsert } = writeClient(undefined)
    const seen = vi.fn((d: unknown) => d as typeof activeLearner)
    await updateLanguageMemory(client, 'u1', 'ta', seen)
    expect(seen).toHaveBeenCalledWith(emptyMemoryData())
    expect(upsert).toHaveBeenCalledOnce()
  })

  it('writes nothing when the change returns null', async () => {
    const { client, upsert } = writeClient(activeLearner)
    expect(await updateLanguageMemory(client, 'u1', 'ta', () => null)).toEqual(activeLearner)
    expect(upsert).not.toHaveBeenCalled()
  })

  it('throws on a write error', async () => {
    const { client } = writeClient(activeLearner, { message: 'denied' })
    await expect(updateLanguageMemory(client, 'u1', 'ta', d => d)).rejects.toThrow('denied')
  })
})

describe('serialMemoryWriter', () => {
  it('runs changes one after another and survives a failed one', async () => {
    const { client, upsert } = writeClient(activeLearner)
    const write = serialMemoryWriter(client, 'u1', 'ta')
    const order: string[] = []
    const failing = write(() => {
      order.push('a')
      throw new Error('bad')
    })
    const ok = write(d => (order.push('b'), d))
    await expect(failing).rejects.toThrow('bad')
    await ok
    expect(order).toEqual(['a', 'b'])
    expect(upsert).toHaveBeenCalledOnce()
  })
})
