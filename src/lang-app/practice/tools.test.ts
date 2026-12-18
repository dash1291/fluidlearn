import { validateToolArguments } from '@earendil-works/pi-ai'
import { describe, expect, it, vi } from 'vitest'
import { createWithItems, word } from './fixtures'
import { createMemoryPracticeStore } from './store'
import { createPracticeTools } from './tools'
import { PRACTICE_SUMMARY_TOOL } from './summary'
import { PRACTICE_RECORD_TOOL } from './verdict'

vi.mock('../tools/piDefinitions', () => ({
  createLanguageTools: () => ['show_fill_blank', 'set_learning_plan', 'update_learning_plan'].map((name) => ({ name })),
}))

const items = [word('a'), word('b')]

const declared = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ kind: 'word' as const, word: `w${i + 1}`, meaning: `m${i + 1}` }))

async function setup(userId: string | null = 'u1', answeredToolCallId?: string, sessionItems = items) {
  const store = createMemoryPracticeStore()
  const session = await createWithItems(store, 'u1', 'kannada', sessionItems, 1000)
  const sent: { toolName: string; args: any }[] = []
  const tools = createPracticeTools((e) => sent.push(e as any), {
    language: 'kannada',
    sessionId: session.id,
    store: async () => store,
    getUserId: async () => userId,
    now: () => 2000,
    answeredToolCallId,
  })
  const record = tools.find((t) => t.name === 'record_practice_result')!
  const call = (args: object) =>
    record.execute('call1', {
      correct: true,
      answer: 'x',
      correctForm: 'x',
      correction: '',
      causeItemId: null,
      missNote: '',
      ...args,
    } as any) as Promise<{ content: { text: string }[]; details: any }>
  const start = (n: number) =>
    tools.find((t) => t.name === 'start_practice')!.execute('call0', { items: declared(n) } as any) as Promise<{
      content: { text: string }[]
      details: any
    }>
  return { store, session, sent, tools, call, start }
}

describe('record_practice_result', () => {
  it('records a result and lists the items still without one', async () => {
    const { call, store, session } = await setup()

    const out = await call({ itemId: 'word:a' })

    expect(out.details).toEqual({ recorded: true, remaining: ['word:b'], answered: 1, size: 2 })
    expect((await store.getById('u1', session.id))!.results).toHaveLength(1)
  })

  it('sends a verdict item with the call args and the details on a right result', async () => {
    const { call, sent } = await setup()

    await call({ itemId: 'word:a', correctForm: 'A' })

    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({
      type: 'tool_call',
      toolName: PRACTICE_RECORD_TOOL,
      args: { itemId: 'word:a', correct: true, correctForm: 'A', recorded: true, answered: 1, size: 2 },
    })
    expect(sent[0].args).not.toHaveProperty('causeLabel')
  })

  it('stores the answered card id with the result and in the details and the sent verdict', async () => {
    const { call, store, session, sent } = await setup('u1', 'card1')

    const out = await call({ itemId: 'word:a' })

    expect(out.details.cardToolCallId).toBe('card1')
    expect(sent[0].args.cardToolCallId).toBe('card1')
    expect((await store.getById('u1', session.id))!.results[0].cardToolCallId).toBe('card1')
  })

  it('has no card id when the learner typed a message', async () => {
    const { call, store, session } = await setup()

    const out = await call({ itemId: 'word:a' })

    expect(out.details).not.toHaveProperty('cardToolCallId')
    expect((await store.getById('u1', session.id))!.results[0]).not.toHaveProperty('cardToolCallId')
  })

  it('names the cause item in the verdict when the miss came from another item', async () => {
    const { call, sent } = await setup()

    const out = await call({ itemId: 'word:a', correct: false, causeItemId: 'word:b', missNote: 'n', correction: 'c' })

    expect(sent[0].args).toMatchObject({ correct: false, causeItemId: 'word:b', causeLabel: expect.stringContaining('b') })
    expect(out.details.causeLabel).toBe(sent[0].args.causeLabel)
  })

  it('sends no verdict item for a refused call', async () => {
    const { call, sent } = await setup()

    await call({ itemId: 'word:z' })
    await call({ itemId: 'word:a', correct: false, causeItemId: 'word:z' })

    expect(sent).toHaveLength(0)
  })

  it('refuses to record into an abandoned session', async () => {
    const { call, store, session } = await setup()
    await store.abandon('u1', session.id, 1500)

    const out = await call({ itemId: 'word:a' })

    expect(out.details).toEqual({ recorded: false, reason: 'session_abandoned' })
    expect(out.content[0].text).toContain('started over')
    expect((await store.getById('u1', session.id))!.results).toHaveLength(0)
  })

  it('start_practice refuses an abandoned session', async () => {
    const { start, store, session } = await setup('u1', undefined, [])
    await store.abandon('u1', session.id, 1500)

    const out = await start(5)

    expect(out.details).toEqual({ started: false, reason: 'session_abandoned' })
    expect(out.content[0].text).toContain('started over')
    expect((await store.getById('u1', session.id))!.items).toEqual([])
  })

  it('refuses an item that is not in the session', async () => {
    const { call } = await setup()

    expect((await call({ itemId: 'word:z' })).details).toEqual({ recorded: false, reason: 'unknown_item' })
  })

  it('refuses a miss caused by an item that is not in the session', async () => {
    const { call } = await setup()

    const out = await call({ itemId: 'word:a', correct: false, causeItemId: 'word:z', missNote: 'n' })

    expect(out.details).toEqual({ recorded: false, reason: 'unknown_cause_item' })
  })

  it('records a miss with a null cause item', async () => {
    const { call, store, session } = await setup()

    const out = await call({ itemId: 'word:a', correct: false, causeItemId: null, missNote: 'spelling' })

    expect(out.details.recorded).toBe(true)
    expect((await store.getById('u1', session.id))!.results[0].causeItemId).toBeNull()
  })

  describe('arguments validated as in the agent loop', () => {
    const validated = async (causeItemId: unknown) => {
      const { tools, store, session } = await setup()
      const record = tools.find((t) => t.name === 'record_practice_result')!
      const args = validateToolArguments(record, {
        type: 'toolCall',
        id: 'c1',
        name: 'record_practice_result',
        arguments: {
          itemId: 'word:a',
          correct: false,
          answer: 'x',
          correctForm: 'y',
          correction: 'c',
          causeItemId,
          missNote: 'n',
        },
      } as any)
      const out = (await record.execute('c1', args)) as { details: any }
      return { out, saved: (await store.getById('u1', session.id))!.results[0] }
    }

    it('records a null cause', async () => {
      const { out, saved } = await validated(null)
      expect(out.details.recorded).toBe(true)
      expect(saved.causeItemId).toBeNull()
    })

    it('records an empty-string cause as no cause', async () => {
      const { out, saved } = await validated('')
      expect(out.details.recorded).toBe(true)
      expect(saved.causeItemId).toBeNull()
    })

    it('records a cause that is a session item', async () => {
      const { out, saved } = await validated('word:b')
      expect(out.details.recorded).toBe(true)
      expect(saved.causeItemId).toBe('word:b')
    })

    it('refuses an unknown non-null cause', async () => {
      const { out } = await validated('word:z')
      expect(out.details).toEqual({ recorded: false, reason: 'unknown_cause_item' })
    })
  })

  it('refuses a second result for the same item', async () => {
    const { call } = await setup()
    await call({ itemId: 'word:a' })

    expect((await call({ itemId: 'word:a', correct: false })).details).toEqual({
      recorded: false,
      reason: 'already_answered',
    })
  })

  it('finishes the session, sets the score and sends the score card once with data computed in code', async () => {
    const { call, store, session, sent } = await setup()
    await createWithItems(store, 'u1', 'kannada', items, 500).then((old) =>
      store.save('u1', { ...old, results: [], finishedAt: 600, score: 1 }),
    )

    await call({ itemId: 'word:a' })
    expect(sent.map((e) => e.toolName)).toEqual([PRACTICE_RECORD_TOOL])
    const out = await call({
      itemId: 'word:b',
      correct: false,
      answer: 'wrong',
      correctForm: 'right',
      correction: 'use right',
      causeItemId: 'word:a',
      missNote: 'mixed up a',
    })

    expect(out.details).toMatchObject({ finished: true, score: 1 })
    expect((await store.getById('u1', session.id))).toMatchObject({ finishedAt: 2000, score: 1 })
    expect(sent.map((e) => e.toolName)).toEqual([PRACTICE_RECORD_TOOL, PRACTICE_RECORD_TOOL, PRACTICE_SUMMARY_TOOL])
    expect(sent[2].args).toMatchObject({
      score: 1,
      size: 2,
      areas: [{ causeItemId: 'word:a' }],
      pastScores: [{ score: 1, size: 2, finishedAt: 600 }],
    })
    expect(sent[2].args.results.map((r: any) => [r.itemId, r.correct, r.correction])).toEqual([
      ['word:a', true, ''],
      ['word:b', false, 'use right'],
    ])
  })

  it('refuses a result once the session is finished', async () => {
    const { call, store, session } = await setup()
    await store.save('u1', { ...session, finishedAt: 5, score: 0 })

    expect((await call({ itemId: 'word:a' })).details).toEqual({ recorded: false, reason: 'session_finished' })
  })

  it('does not find another user\'s session', async () => {
    const { call } = await setup('someone-else')

    expect((await call({ itemId: 'word:a' })).details).toEqual({ recorded: false, reason: 'session_not_found' })
  })

  it('does not offer the score card or the plan tools to the model', async () => {
    const { tools } = await setup()

    const names = tools.map((t) => t.name)
    expect(names).not.toContain(PRACTICE_SUMMARY_TOOL)
    expect(names).not.toContain('set_learning_plan')
    expect(names).toContain('show_fill_blank')
  })
})

describe('start_practice', () => {
  const empty = () => setup('u1', undefined, [])

  it('refuses 4 items', async () => {
    const { start, store, session } = await empty()

    expect((await start(4)).details).toMatchObject({ started: false, reason: 'item_count' })
    expect((await store.getById('u1', session.id))!.items).toEqual([])
  })

  it('refuses 11 items', async () => {
    const { start } = await empty()

    expect((await start(11)).details).toMatchObject({ started: false, reason: 'item_count' })
  })

  it('accepts 5 items and stores them with ids', async () => {
    const { start, store, session } = await empty()

    const out = await start(5)

    expect(out.details).toMatchObject({ started: true, size: 5 })
    expect(out.details.items[0]).toEqual({ id: 'item-1', label: 'w1 (m1)' })
    expect((await store.getById('u1', session.id))!.items).toHaveLength(5)
    expect((await store.getById('u1', session.id))!.items[0]).toEqual({ id: 'item-1', kind: 'word', word: 'w1', translation: 'm1' })
  })

  it('stores a pattern with its examples and trap', async () => {
    const { tools, store, session } = await empty()
    const items = [
      { kind: 'pattern', pattern: 'p1', meaning: 'm1', trap: 't', examples: [{ native: 'n', romanized: 'r', english: 'e' }] },
      ...declared(4),
    ]

    await tools.find((t) => t.name === 'start_practice')!.execute('c', { items } as any)

    expect((await store.getById('u1', session.id))!.items[0]).toMatchObject({
      kind: 'pattern',
      pattern: 'p1',
      meaning: 'm1',
      trap: 't',
      examples: [{ native: 'n', romanized: 'r', english: 'e' }],
    })
  })

  it('refuses a second call', async () => {
    const { start } = await empty()
    await start(5)

    const out = await start(5)

    expect(out.details).toMatchObject({ started: false, reason: 'already_started' })
    expect(out.details.items[0]).toEqual({ id: 'item-1', label: 'w1 (m1)' })
    expect(out.content[0].text).toContain('item-5: w5 (m5)')
  })

  it('refuses on a finished session', async () => {
    const { start, store, session } = await empty()
    await store.save('u1', { ...session, finishedAt: 5, score: 0 })

    expect((await start(5)).details).toMatchObject({ started: false, reason: 'session_finished' })
  })

  it('refuses when not signed in', async () => {
    const { start } = await setup(null, undefined, [])

    expect((await start(5)).details).toMatchObject({ started: false, reason: 'not_signed_in' })
  })
})

describe('record_practice_result before and after start_practice', () => {
  it('refuses before start_practice and says to call it first', async () => {
    const { call } = await setup('u1', undefined, [])

    const out = await call({ itemId: 'item-1' })

    expect(out.details).toEqual({ recorded: false, reason: 'not_started' })
    expect(out.content[0].text).toContain('start_practice')
  })

  it('refuses an id the tutor did not declare', async () => {
    const { call, start } = await setup('u1', undefined, [])
    await start(5)

    const out = await call({ itemId: 'item-9' })

    expect(out.details).toEqual({ recorded: false, reason: 'unknown_item' })
    expect(out.content[0].text).toContain('item-1: w1 (m1)')
    expect(out.content[0].text).toContain('Still without a result: item-1, item-2, item-3, item-4, item-5')
  })

  it('finishes and scores after the last declared item', async () => {
    const { call, start, store, session } = await setup('u1', undefined, [])
    await start(5)

    for (let i = 1; i <= 4; i++) expect((await call({ itemId: `item-${i}`, correct: i !== 2, correction: 'c', missNote: 'n' })).details.recorded).toBe(true)
    expect((await store.getById('u1', session.id))!.finishedAt).toBeNull()
    const last = await call({ itemId: 'item-5' })

    expect(last.details).toMatchObject({ finished: true, score: 4 })
    expect(await store.getById('u1', session.id)).toMatchObject({ finishedAt: 2000, score: 4 })
  })
})

describe('parallel practice tool calls', () => {
  it('keeps both results when two record_practice_result calls start together', async () => {
    const { call, store, session } = await setup()
    const getById = store.getById.bind(store)
    store.getById = async (userId, id) => {
      const found = await getById(userId, id)
      await new Promise((resolve) => setTimeout(resolve, 0))
      return found
    }

    await Promise.all([call({ itemId: 'word:a' }), call({ itemId: 'word:b' })])

    expect((await getById('u1', session.id))!.results.map((r) => r.itemId).sort()).toEqual(['word:a', 'word:b'])
  })
})
