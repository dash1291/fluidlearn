import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, activeLearner, newLearner } from '@/lang-app/memory/contextFixtures'
import { buildMemoryContext } from '@/lang-app/memory/context'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  tables: {} as Record<string, unknown>,
  config: null as null | Record<string, (...args: any[]) => any>,
}))
const getSystemPrompt = vi.hoisted(() => vi.fn((..._args: unknown[]) => 'prompt'))
const createLanguageTools = vi.hoisted(() => vi.fn((..._args: unknown[]) => []))

vi.mock('@fluid/ui', () => ({
  createAgentRoute: (config: Record<string, (...args: any[]) => any>) => {
    state.config = config
    return () => null
  },
}))
vi.mock('@/lang-app/system-prompt', () => ({ getSystemPrompt }))
vi.mock('@/lang-app/tools/piDefinitions', () => ({ createLanguageTools }))
vi.mock('@/lang-app/tools/learnVerdict', () => ({ createLearnVerdictTool: () => ({}) }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: state.tables[table] ?? null }),
      }
      return chain
    },
  }),
}))

await import('./route')

const forged = { memoryContext: 'FORGED CONTEXT', plan: { goal: 'FORGED PLAN' } }
const body = () => ({ language: 'ta', languageName: 'Tamil', ...forged })
const lastCall = <T>(fn: { mock: { calls: T[][] } }) => fn.mock.calls[fn.mock.calls.length - 1]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  getSystemPrompt.mockClear()
  createLanguageTools.mockClear()
})

describe('agent message route', () => {
  it('builds the prompt and tools from the learner row, not the request body', async () => {
    state.user = { id: 'u1' }
    state.tables = { language_memory: { data: activeLearner }, conversation_history: { messages: [] } }
    const params = body()
    const request = new Request('http://x')

    await state.config!.loadHistory(params, request)
    state.config!.buildSystemPrompt(params)
    state.config!.buildTools(params, () => {})

    expect(getSystemPrompt.mock.calls[0][2] as string).toBe(buildMemoryContext(activeLearner))
    expect(getSystemPrompt.mock.calls[0][2] as string).not.toContain('FORGED')
    const ctx = createLanguageTools.mock.calls[0][1] as { memoryContext: string; plan: unknown }
    expect(ctx.memoryContext).toBe(buildMemoryContext(activeLearner))
    expect(ctx.plan).toEqual(activeLearner.learningPlan)
    expect(params).not.toHaveProperty('memoryContext')
    expect(params).not.toHaveProperty('plan')
  })

  it('uses a null context and plan when the learner has no row', async () => {
    state.user = { id: 'u1' }
    state.tables = { conversation_history: { messages: [] } }
    const params = body()

    await state.config!.loadHistory(params, new Request('http://x'))
    state.config!.buildSystemPrompt(params)
    state.config!.buildTools(params, () => {})

    expect(lastCall(getSystemPrompt)[2]).toBeNull()
    expect((lastCall(createLanguageTools)[1] as { plan: unknown }).plan).toBeNull()
  })

  it('uses a null context for a learner with an empty row', async () => {
    state.user = { id: 'u1' }
    state.tables = { language_memory: { data: newLearner }, conversation_history: { messages: [] } }
    const params = body()

    await state.config!.loadHistory(params, new Request('http://x'))
    state.config!.buildSystemPrompt(params)

    expect(lastCall(getSystemPrompt)[2]).toBeNull()
  })

  it('signed out: reads no row and ignores the body context and plan', async () => {
    state.user = null
    state.tables = { language_memory: { data: activeLearner } }
    const params = body()

    expect(await state.config!.loadHistory(params, new Request('http://x'))).toBeNull()
    state.config!.buildSystemPrompt(params)
    state.config!.buildTools(params, () => {})

    expect(lastCall(getSystemPrompt)[2]).toBeNull()
    const ctx = lastCall(createLanguageTools)[1] as { memoryContext?: unknown; plan?: unknown }
    expect(ctx.memoryContext ?? null).toBeNull()
    expect(ctx.plan ?? null).toBeNull()
  })
})
