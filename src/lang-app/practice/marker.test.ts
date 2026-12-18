import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readMarker } from './marker'

const clientReturning = (result: { data: unknown; error: { message: string } | null }) =>
  ({
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => result }) }) }) }),
  }) as unknown as SupabaseClient

describe('readMarker', () => {
  it('reports the column as unavailable when the select fails, as when the column does not exist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const read = await readMarker(clientReturning({ data: null, error: { message: 'column does not exist' } }), 'u', 'tamil')

    expect(read).toEqual({ available: false, marker: null })
  })

  it('reads a null marker and a stored one', async () => {
    expect(await readMarker(clientReturning({ data: null, error: null }), 'u', 'tamil')).toEqual({ available: true, marker: null })
    expect(
      await readMarker(clientReturning({ data: { extracted_through_ts: 1700 }, error: null }), 'u', 'tamil'),
    ).toEqual({ available: true, marker: 1700 })
  })
})
