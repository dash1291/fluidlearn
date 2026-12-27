import { beforeEach, describe, expect, it, vi } from 'vitest'


const { resolve, listForLanguage } = vi.hoisted(() => ({ resolve: vi.fn(), listForLanguage: vi.fn() }))

vi.mock('./resolve', () => ({ resolvePracticeSession: resolve }))
vi.mock('./compactions', () => ({ createSupabaseCompactionStore: () => ({ listForLanguage }) }))
vi.mock('./material', () => ({ practiceMaterial: vi.fn((a: { memory: unknown }) => `material:${JSON.stringify(a.memory)}`) }))
vi.mock('./learnSummary', () => ({ learnSummaryFrom: vi.fn((m: unknown[] | null) => (m ? 'summary' : null)) }))

import { loadPracticeBootstrap } from './bootstrap'
import { UnsupportedLanguageError } from '@/lang-app/learn/bootstrap'

function client(rows: Record<string, unknown>) {
  return {
    from: (table: string) => {
      const q: Record<string, unknown> = {}
      q.select = () => q
      q.eq = () => q
      q.maybeSingle = async () => ({ data: rows[table] ?? null })
      return q
    },
  } as never
}

const session = (items: unknown[]) => ({ id: 's1', items, messages: [{ role: 'user' }], results: [{ itemId: 'item-1' }] })

describe('loadPracticeBootstrap', () => {
  beforeEach(() => {
    resolve.mockReset().mockResolvedValue({ status: 'ready', session: session([{}, {}]), resumed: false })
    listForLanguage.mockReset().mockResolvedValue([])
  })

  it('calls the resolver with the user client, id and language', async () => {
    const supabase = client({})
    await loadPracticeBootstrap(supabase, 'u1', 'spanish')
    expect(resolve).toHaveBeenCalledWith(expect.objectContaining({ supabase, userId: 'u1', language: 'spanish' }))
  })

  it('returns the session with material, summary and progress', async () => {
    const out = await loadPracticeBootstrap(
      client({
        language_memory: { data: { m: 1 } },
        conversation_history: { messages: [{ role: 'user' }] },
        language_time: { total_seconds: 9 },
      }),
      'u1',
      'spanish',
    )
    expect(out).toEqual({
      sessionId: 's1',
      language: 'spanish',
      languageName: 'Spanish',
      initialSize: 2,
      initialMessages: [{ role: 'user' }],
      initialAnswered: 1,
      initialMemory: { m: 1 },
      learnSummary: 'summary',
      material: 'material:{"m":1}',
      initialTotalSeconds: 9,
    })
  })

  it('uses defaults with no rows', async () => {
    const out = await loadPracticeBootstrap(client({}), 'u1', 'spanish')
    expect(out).toMatchObject({ initialMemory: null, learnSummary: null, initialTotalSeconds: 0 })
  })

  it('fewer than 5 pool items yields initialSize 0', async () => {
    resolve.mockResolvedValue({ status: 'ready', session: session([]), resumed: false })
    const out = await loadPracticeBootstrap(client({}), 'u1', 'spanish')
    expect(out).toMatchObject({ initialSize: 0 })
  })

  it('returns null when the resolver reports unauthenticated', async () => {
    resolve.mockResolvedValue({ status: 'unauthenticated' })
    expect(await loadPracticeBootstrap(client({}), 'u1', 'spanish')).toBeNull()
  })

  it('returns { empty: true } with the study time and writes no row when the resolver reports empty', async () => {
    resolve.mockResolvedValue({ status: 'empty' })
    const write = vi.fn()
    const supabase = {
      from: (table: string) => {
        const q: Record<string, unknown> = { insert: write, upsert: write, update: write, delete: write }
        q.select = () => q
        q.eq = () => q
        q.maybeSingle = async () => ({ data: table === 'language_time' ? { total_seconds: 9 } : null })
        return q
      },
    } as never
    expect(await loadPracticeBootstrap(supabase, 'u1', 'spanish')).toEqual({ empty: true, initialTotalSeconds: 9 })
    expect(write).not.toHaveBeenCalled()
  })

  it('throws the typed error for an unsupported language', async () => {
    await expect(loadPracticeBootstrap(client({}), 'u1', 'klingon')).rejects.toBeInstanceOf(UnsupportedLanguageError)
    expect(resolve).not.toHaveBeenCalled()
  })
})
