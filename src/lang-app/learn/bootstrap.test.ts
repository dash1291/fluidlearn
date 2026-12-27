import { beforeEach, describe, expect, it, vi } from 'vitest'


const { listForLanguage, getById, listSessions } = vi.hoisted(() => ({ listForLanguage: vi.fn(), getById: vi.fn(), listSessions: vi.fn() }))

vi.mock('@/lang-app/practice/compactions', () => ({
  createSupabaseCompactionStore: () => ({ listForLanguage }),
}))
vi.mock('@/lang-app/practice/store', () => ({
  createSupabasePracticeStore: () => ({ getById, listForLanguage: listSessions }),
  isSessionId: (v: unknown) => typeof v === 'string' && v.startsWith('sess'),
}))
vi.mock('@/lang-app/practice/nudge', () => ({ loadPracticeNudge: vi.fn(async () => 'practise') }))
vi.mock('@/lang-app/practice/session', () => ({ areasToWorkOn: () => [1, 2] }))

import { loadLearnBootstrap, UnsupportedLanguageError } from './bootstrap'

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

describe('loadLearnBootstrap', () => {
  beforeEach(() => {
    listForLanguage.mockReset().mockResolvedValue([{ extract: { items: [{ text: 'hola' }] } }, { extract: null }])
    getById.mockReset()
    listSessions.mockReset().mockResolvedValue([])
  })

  it('returns every field the page needs', async () => {
    const out = await loadLearnBootstrap(
      client({
        conversation_history: { messages: [{ role: 'user' }] },
        language_memory: { data: { words: [] } },
        language_time: { total_seconds: 42 },
      }),
      'u1',
      'spanish',
    )
    expect(out).toEqual({
      language: 'spanish',
      languageName: 'Spanish',
      initialMessages: [{ role: 'user' }],
      initialMemory: { words: [] },
      initialExtractItems: [{ text: 'hola' }],
      practiceHandoff: null,
      practiceNudge: 'practise',
      initialTotalSeconds: 42,
    })
  })

  it('uses the page defaults for a user with no rows', async () => {
    listForLanguage.mockResolvedValue([])
    const out = await loadLearnBootstrap(client({}), 'u1', 'spanish')
    expect(out.initialMessages).toEqual([])
    expect(out.initialMemory).toBeNull()
    expect(out.initialTotalSeconds).toBe(0)
    expect(out.initialExtractItems).toEqual([])
  })

  it('treats a failed compaction read as empty', async () => {
    listForLanguage.mockRejectedValue(new Error('no table'))
    const out = await loadLearnBootstrap(client({}), 'u1', 'spanish')
    expect(out.initialExtractItems).toEqual([])
  })

  it('builds the handoff from a finished session and skips the nudge', async () => {
    getById.mockResolvedValue({ finishedAt: 5 })
    const out = await loadLearnBootstrap(client({}), 'u1', 'spanish', 'sess-1')
    expect(out.practiceHandoff).toEqual({ sessionId: 'sess-1', areaCount: 2 })
    expect(out.practiceNudge).toBeNull()
  })

  it('has no handoff when the session read fails', async () => {
    getById.mockRejectedValue(new Error('x'))
    const out = await loadLearnBootstrap(client({}), 'u1', 'spanish', 'sess-1')
    expect(out.practiceHandoff).toBeNull()
  })

  it('throws the typed error for an unsupported language', async () => {
    await expect(loadLearnBootstrap(client({}), 'u1', 'klingon')).rejects.toBeInstanceOf(UnsupportedLanguageError)
  })
})
