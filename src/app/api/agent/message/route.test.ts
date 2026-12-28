import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, activeLearner, newLearner } from '@/lang-app/memory/contextFixtures'
import { buildMemoryContext } from '@/lang-app/memory/context'
import { emptyMemoryData } from '@/lang-app/memory/progress'
import { detail, roadmap } from '@/lang-app/plan/fixtures'
import { setPlan } from '@/lang-app/memory/progress'

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  tables: {} as Record<string, unknown>,
  config: null as null | Record<string, (...args: any[]) => any>,
  written: [] as { table: string; row: any; options: unknown }[],
}))
const getSystemPrompt = vi.hoisted(() => vi.fn((..._args: unknown[]) => 'prompt'))
const createLanguageTools = vi.hoisted(() => vi.fn((..._args: unknown[]) => []))
const createLearnVerdictTool = vi.hoisted(() => vi.fn((..._args: unknown[]) => ({})))

vi.mock('@fluid/ui', () => ({
  createAgentRoute: (config: Record<string, (...args: any[]) => any>) => {
    state.config = config
    return () => null
  },
}))
vi.mock('@/lang-app/system-prompt', () => ({ getSystemPrompt }))
vi.mock('@/lang-app/tools/piDefinitions', () => ({ createLanguageTools }))
vi.mock('@/lang-app/tools/learnVerdict', () => ({ createLearnVerdictTool }))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: state.user } }) },
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: state.tables[table] ?? null }),
        then: (resolve: (v: unknown) => unknown) => resolve({ data: state.tables[table] ?? [], error: null }),
        upsert: async (row: unknown, options: unknown) => {
          state.written.push({ table, row, options })
          return { error: null }
        },
      }
      return chain
    },
  }),
}))

const { POST } = await import('./route')

const forged = { memoryContext: 'FORGED CONTEXT', plan: { goal: 'FORGED PLAN' } }
const body = () => ({ language: 'ta', languageName: 'Tamil', ...forged })
const lastCall = <T>(fn: { mock: { calls: T[][] } }) => fn.mock.calls[fn.mock.calls.length - 1]

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  getSystemPrompt.mockClear()
  createLanguageTools.mockClear()
  createLearnVerdictTool.mockClear()
  state.written = []
})

const memoryWrites = () => state.written.filter(w => w.table === 'language_memory')
const lastMemory = () => memoryWrites()[memoryWrites().length - 1].row.data as typeof activeLearner

const toolCall = (id: string, name: string, args: Record<string, unknown>) => ({
  role: 'assistant',
  content: [{ type: 'toolCall', id, name, arguments: args }],
})

// The route reads the submitted tool result from a copy of the request body.
async function turn(history: unknown[], toolResult?: unknown, memory: unknown = activeLearner) {
  state.user = { id: 'u1' }
  state.tables = { language_memory: { data: memory }, conversation_history: { messages: history } }
  const params = body()
  const request = new Request('http://x', { method: 'POST', body: JSON.stringify({ ...params, ...(toolResult ? { toolResult } : {}) }) })
  await POST(request)
  await state.config!.loadHistory(params, request)
  return params
}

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
    const ctx = createLanguageTools.mock.calls[0][1] as { plan: unknown }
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

  it('signed out: answers 401 and reads and writes nothing', async () => {
    state.user = null
    state.tables = { language_memory: { data: activeLearner } }

    const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body()) }))

    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(memoryWrites()).toEqual([])
  })

  it('writes the row with upsert on user_id,language', async () => {
    await turn([])
    expect(memoryWrites()[0].options).toEqual({ onConflict: 'user_id,language' })
    expect(memoryWrites()[0].row).toMatchObject({ user_id: 'u1', language: 'ta' })
  })

  describe('session boundary', () => {
    const last = (minutesAgo: number) => ({ ...activeLearner, lastSessionDate: NOW - minutesAgo * 60_000 })

    it('counts a turn 31 minutes after the last one', async () => {
      await turn([], undefined, last(31))
      expect(lastMemory().sessionCount).toBe(activeLearner.sessionCount + 1)
      expect(lastMemory().lastSessionDate).toBe(NOW)
    })

    it('does not count a turn 29 minutes after the last one', async () => {
      await turn([], undefined, last(29))
      expect(lastMemory().sessionCount).toBe(activeLearner.sessionCount)
    })

    it('builds the context before the turn counts, so days since last session is not reset', async () => {
      const params = await turn([], undefined, { ...activeLearner, lastSessionDate: NOW - 3 * 86_400_000 })
      state.config!.buildSystemPrompt(params)
      expect(lastCall(getSystemPrompt)[2] as string).toContain('Days since last session: 3')
    })
  })

  describe('answers', () => {
    const flashcard = toolCall('c1', 'show_flashcard', { front: 'neeru', back: 'water' })
    const result = (id: string, toolName: string, details: unknown) => ({ role: 'toolResult', toolCallId: id, toolName, details })

    it('a flashcard rated good is correct', async () => {
      await turn([flashcard], result('c1', 'show_flashcard', { rating: 'good' }), emptyMemoryData())
      expect(lastMemory().words.neeru).toMatchObject({ correctCount: 1, incorrectCount: 0, meaning: 'water' })
      expect(lastMemory().totalExercises).toBe(1)
      expect(lastMemory().totalCorrect).toBe(1)
    })

    it('a flashcard rated again is wrong', async () => {
      await turn([flashcard], result('c1', 'show_flashcard', { rating: 'again' }), emptyMemoryData())
      expect(lastMemory().words.neeru.incorrectCount).toBe(1)
    })

    it('a replayed result already in the stored history writes no exercise', async () => {
      const stored = result('c1', 'show_flashcard', { rating: 'good' })
      await turn([flashcard, stored], stored, emptyMemoryData())
      expect(lastMemory().totalExercises).toBe(0)
      expect(lastMemory().words).toEqual({})
    })

    it('a skipped result writes no exercise', async () => {
      await turn([flashcard], result('c1', 'show_flashcard', { skipped: true }), emptyMemoryData())
      expect(lastMemory().totalExercises).toBe(0)
      expect(lastMemory().words).toEqual({})
    })

    it('a tutor-graded card writes nothing until the verdict, and the verdict tool gets the card', async () => {
      const card = toolCall('c2', 'show_fill_blank', { correct_answer: 'mane' })
      const params = await turn([card], result('c2', 'show_fill_blank', { answer: 'mane' }), emptyMemoryData())
      expect(lastMemory().totalExercises).toBe(0)

      state.config!.buildTools(params, () => {}, 'c2')
      const recording = lastCall(createLearnVerdictTool)[2] as { card: { toolName: string; input: unknown }; memory: unknown }
      expect(recording.card).toMatchObject({ toolName: 'show_fill_blank', input: { correct_answer: 'mane' } })
      expect(typeof recording.memory).toBe('function')
    })

    it('passes a memory writer to the tools', async () => {
      const params = await turn([])
      state.config!.buildTools(params, () => {})
      expect(typeof (lastCall(createLanguageTools)[1] as { memory: unknown }).memory).toBe('function')
    })

    describe('update_learning_plan', () => {
      const planned = () => setPlan(emptyMemoryData(), roadmap)
      const update = toolCall('c3', 'update_learning_plan', { completedUnitId: 'm1u1' })

      it('completes the unit when the learner accepts, leaving the next unit without detail when none is designed', async () => {
        await turn([update], result('c3', 'update_learning_plan', { accepted: true }), planned())
        const units = lastMemory().learningPlan!.milestones[0].units!
        expect(units[0].status).toBe('completed')
        expect(units[1].status).toBe('in_progress')
        expect(units[1].detail).toBeUndefined()
      })

      it('does not complete anything for a skipped card', async () => {
        await turn([update], result('c3', 'update_learning_plan', { skipped: true }), planned())
        expect(lastMemory().learningPlan!.milestones[0].units![0].status).toBe('in_progress')
      })

      it.each(['designing', 'failed'])('ignores a %s design row for the next unit', async status => {
        state.user = { id: 'u1' }
        state.tables = {
          language_memory: { data: planned() },
          conversation_history: { messages: [update] },
          plan_design_units: [{ unit_id: 'm1u2', status, detail, started_at: new Date(NOW).toISOString() }],
        }
        const params = body()
        const request = new Request('http://x', {
          method: 'POST',
          body: JSON.stringify({ ...params, toolResult: result('c3', 'update_learning_plan', { accepted: true }) }),
        })
        await POST(request)
        await state.config!.loadHistory(params, request)
        expect(lastMemory().learningPlan!.milestones[0].units![1].detail).toBeUndefined()
      })

      it('gives the next unit detail the design store holds', async () => {
        state.user = { id: 'u1' }
        state.tables = {
          language_memory: { data: planned() },
          conversation_history: { messages: [update] },
          plan_design_units: [{ unit_id: 'm1u2', status: 'ready', detail, started_at: new Date(NOW).toISOString() }],
        }
        const params = body()
        const request = new Request('http://x', {
          method: 'POST',
          body: JSON.stringify({ ...params, toolResult: result('c3', 'update_learning_plan', { accepted: true }) }),
        })
        await POST(request)
        await state.config!.loadHistory(params, request)
        expect(lastMemory().learningPlan!.milestones[0].units![1].detail).toEqual(detail)
      })
    })
  })
})
