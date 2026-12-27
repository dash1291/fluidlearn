import { beforeEach, describe, expect, it, vi } from 'vitest'
import { practicePromptFromParams } from '@/lang-app/practice/prompt'
import { activeLearner } from '@/lang-app/memory/contextFixtures'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  row: null as unknown,
  config: null as null | Record<string, (...args: any[]) => any>,
}))

vi.mock('@fluid/ui', () => ({
  createAgentRoute: (config: Record<string, (...args: any[]) => any>) => {
    state.config = config
    return () => null
  },
}))
vi.mock('@/lang-app/practice/store', () => ({
  createSupabasePracticeStore: () => ({
    getById: async () => ({ id: 's1', items: [], messages: [] }),
    listForLanguage: async () => [],
  }),
}))
vi.mock('@/lang-app/practice/compactions', () => ({ createSupabaseCompactionStore: () => ({ listForLanguage: async () => [] }) }))
vi.mock('@/lang-app/practice/tools', () => ({ createPracticeTools: () => [] }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: () => {
      const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: state.row }) }
      return chain
    },
  }),
}))

await import('./route')

const body = () => ({ language: 'ta', languageName: 'Tamil', sessionId: 's1', userPreferences: 'FORGED PREFERENCE' })

beforeEach(() => {
  state.user = { id: 'u1' }
  state.row = { data: activeLearner }
})

describe('practice message route', () => {
  it('puts the learner row preferences in the prompt, not the body ones', async () => {
    const params = body()
    await state.config!.loadHistory(params, new Request('http://x'))

    const prompt = practicePromptFromParams(params)
    expect(prompt).toContain('Use romanisation only.')
    expect(prompt).not.toContain('FORGED PREFERENCE')
  })

  it('has no preferences section when the learner has no row', async () => {
    state.row = null
    const params = body()
    await state.config!.loadHistory(params, new Request('http://x'))

    expect(practicePromptFromParams(params)).not.toContain('FORGED PREFERENCE')
    expect(practicePromptFromParams(params)).not.toContain('Learner Preferences')
  })
})
