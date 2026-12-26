import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadLanguageMemory } from './server'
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
