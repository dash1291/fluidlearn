import { describe, expect, it, vi } from 'vitest'
import { SUMMARY_PREFIX } from '@fluid/ui'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import {
  createMemoryCompactionStore,
  extractUnextracted,
  messagesAfterMarker,
  parseExtract,
  recordCompaction,
  retryExtracts,
} from './compactions'
import type { CompactionExtract } from './compactions'

const dropped = [{ role: 'user', content: 'hodidde' }] as unknown as AgentMessage[]
const otherDropped = [{ role: 'user', content: 'neeru' }] as unknown as AgentMessage[]
const taught: CompactionExtract = { items: [{ kind: 'verb_form', text: 'hodidde', meaning: 'went (past, I)' }] }

const record = (store: ReturnType<typeof createMemoryCompactionStore>, extract: () => Promise<CompactionExtract>, d = dropped) =>
  recordCompaction({ store, userId: 'u1', language: 'kannada', dropped: d, summary: 'sum', extract })

describe('recordCompaction', () => {
  it('inserts a row with the dropped messages, summary and extract', async () => {
    const store = createMemoryCompactionStore()

    await record(store, async () => taught)

    expect(store.rows).toHaveLength(1)
    expect(store.rows[0]).toMatchObject({ messages: dropped, summary: 'sum', extract: taught, extractError: null })
  })

  it('makes no second row for the same dropped messages', async () => {
    const store = createMemoryCompactionStore()

    await record(store, async () => taught)
    await record(store, async () => taught)

    expect(store.rows).toHaveLength(1)
  })

  it('saves the row with a null extract and the error when the extract fails', async () => {
    const store = createMemoryCompactionStore()

    await record(store, async () => {
      throw new Error('model down')
    })

    expect(store.rows[0]).toMatchObject({ messages: dropped, extract: null, extractError: 'model down' })
  })

  it('throws when the insert fails', async () => {
    const store = createMemoryCompactionStore()
    store.failInsert = true

    await expect(record(store, async () => taught)).rejects.toThrow('insert failed')
  })

  it('does not retry earlier rows in the same call', async () => {
    const store = createMemoryCompactionStore()
    await record(store, async () => {
      throw new Error('model down')
    })

    await record(store, async () => taught, otherDropped)

    expect(store.rows.map((r) => r.extract)).toEqual([null, taught])
  })
})

describe('retryExtracts', () => {
  const retry = (store: ReturnType<typeof createMemoryCompactionStore>, extract: () => Promise<CompactionExtract>) =>
    retryExtracts({ store, userId: 'u1', language: 'kannada', extract })
  const failing = async (): Promise<CompactionExtract> => {
    throw new Error('model down')
  }

  it('fills the extract of an earlier row', async () => {
    const store = createMemoryCompactionStore()
    await record(store, failing)

    await retry(store, async () => taught)

    expect(store.rows[0].extract).toEqual(taught)
  })

  it('counts a failed retry and keeps its error', async () => {
    const store = createMemoryCompactionStore()
    await record(store, failing)

    await retry(store, async () => {
      throw new Error('still down')
    })

    expect(store.rows[0]).toMatchObject({ extract: null, extractAttempts: 1, extractError: 'still down' })
  })

  it('still retries a row that has used 3 attempts', async () => {
    const store = createMemoryCompactionStore()
    await record(store, failing)
    store.rows[0].extractAttempts = 3

    await retry(store, async () => taught)

    expect(store.rows[0].extract).toEqual(taught)
  })

  it('retries the rows with the fewest attempts first when there are more than the per-run bound', async () => {
    const store = createMemoryCompactionStore()
    for (const text of ['a', 'b', 'c', 'd']) {
      await record(store, failing, [{ role: 'user', content: text }] as unknown as AgentMessage[])
    }
    store.rows.slice(0, 3).forEach((r) => (r.extractAttempts = 5))

    await retry(store, async () => taught)

    expect(store.rows[3].extract).toEqual(taught)
    expect(store.rows.filter((r) => r.extract !== null)).toHaveLength(3)
  })

  it('does not throw when listing fails', async () => {
    const store = createMemoryCompactionStore()
    store.failList = true

    await expect(retry(store, async () => taught)).resolves.toBeUndefined()
  })
})

describe('parseExtract', () => {
  it('returns valid JSON as given', () => {
    const json = { items: [{ kind: 'word', text: 'neeru', romanized: 'neeru', meaning: 'water', note: 'n' }] }

    expect(parseExtract(JSON.stringify(json))).toEqual(json)
  })

  it('fails on text that is not JSON', () => {
    expect(() => parseExtract('here are the items')).toThrow()
  })

  it('fails on JSON with an unknown kind', () => {
    expect(() => parseExtract(JSON.stringify({ items: [{ kind: 'idiom', text: 'a', meaning: 'b' }] }))).toThrow()
  })

  it('parses JSON wrapped in a json code fence', () => {
    const json = { items: [{ kind: 'word', text: 'neeru', meaning: 'water' }] }

    expect(parseExtract('```json\n' + JSON.stringify(json) + '\n```')).toEqual(json)
  })

  it('parses JSON wrapped in a plain code fence', () => {
    const json = { items: [{ kind: 'word', text: 'neeru', meaning: 'water' }] }

    expect(parseExtract('```\n' + JSON.stringify(json) + '\n```\n')).toEqual(json)
  })
})

const msg = (ts: number, text = `m${ts}`) => ({ role: 'user', content: text, timestamp: ts }) as unknown as AgentMessage
const summaryMsg = (ts: number) =>
  ({ role: 'user', content: [{ type: 'text', text: `${SUMMARY_PREFIX}earlier` }], timestamp: ts }) as unknown as AgentMessage

describe('messagesAfterMarker', () => {
  it('keeps only messages newer than the marker and drops the summary message', () => {
    const messages = [summaryMsg(900), msg(1), msg(2), msg(3)]

    expect(messagesAfterMarker(messages, 1).map((m) => (m as { timestamp: number }).timestamp)).toEqual([2, 3])
  })

  it('keeps everything but the summary when there is no marker', () => {
    expect(messagesAfterMarker([summaryMsg(9), msg(1), msg(2)], null)).toHaveLength(2)
  })
})

describe('extractUnextracted', () => {
  const run = (
    store: ReturnType<typeof createMemoryCompactionStore>,
    messages: AgentMessage[],
    marker: number | null,
    extract: (m: AgentMessage[]) => Promise<CompactionExtract>,
    advanceMarker: (t: number) => Promise<void> = async () => {},
  ) => extractUnextracted({ store, userId: 'u1', language: 'tamil', messages, marker, extract, advanceMarker })

  it('extracts only the messages after the marker, skipping the summary, and returns the items', async () => {
    const store = createMemoryCompactionStore()
    const seen: AgentMessage[][] = []

    const items = await run(store, [summaryMsg(900), msg(1), msg(2), msg(3)], 1, async (m) => {
      seen.push(m)
      return taught
    })

    expect(seen).toEqual([[msg(2), msg(3)]])
    expect(items).toEqual(taught.items)
    expect(store.rows[0]).toMatchObject({ messages: [msg(2), msg(3)], extract: taught, extractError: null })
  })

  it('makes no extract call, row or marker move when nothing is after the marker', async () => {
    const store = createMemoryCompactionStore()
    const extract = vi.fn(async () => taught)
    const advance = vi.fn(async () => {})

    const items = await run(store, [summaryMsg(900), msg(1), msg(2)], 2, extract, advance)

    expect(items).toEqual([])
    expect(extract).not.toHaveBeenCalled()
    expect(advance).not.toHaveBeenCalled()
    expect(store.rows).toHaveLength(0)
  })

  it('writes the row before the marker moves, and moves it to the newest extracted timestamp', async () => {
    const store = createMemoryCompactionStore()
    const rowsWhenAdvanced: number[] = []
    const advanced: number[] = []

    await run(store, [msg(5), msg(7), msg(6)], null, async () => taught, async (t) => {
      rowsWhenAdvanced.push(store.rows.length)
      advanced.push(t)
    })

    expect(rowsWhenAdvanced).toEqual([1])
    expect(advanced).toEqual([7])
  })

  it('leaves a retryable row with the error when the extract fails, and still moves the marker', async () => {
    const store = createMemoryCompactionStore()
    const advanced: number[] = []

    const items = await run(store, [msg(1), msg(2)], null, async () => {
      throw new Error('model down')
    }, async (t) => {
      advanced.push(t)
    })

    expect(items).toEqual([])
    expect(store.rows[0]).toMatchObject({ extract: null, extractError: 'model down' })
    expect(await store.listUnextracted('u1', 'tamil', 5)).toHaveLength(1)
    expect(advanced).toEqual([2])
  })

  it('does not move the marker when the row cannot be written', async () => {
    const store = createMemoryCompactionStore()
    store.failInsert = true
    const advance = vi.fn(async () => {})

    await expect(run(store, [msg(1)], null, async () => taught, advance)).rejects.toThrow('insert failed')
    expect(advance).not.toHaveBeenCalled()
  })
})

describe('recordCompaction with a marker', () => {
  it('extracts only dropped messages after the marker, keeps all of them in the row, and advances the marker', async () => {
    const store = createMemoryCompactionStore()
    const seen: AgentMessage[][] = []
    const advanced: number[] = []
    const all = [msg(1), msg(2), msg(3)]

    await recordCompaction({
      store,
      userId: 'u1',
      language: 'tamil',
      dropped: all,
      summary: 'sum',
      extract: async (m) => {
        seen.push(m)
        return taught
      },
      marker: 2,
      advanceMarker: async (t) => {
        advanced.push(t)
      },
    })

    expect(seen).toEqual([[msg(3)]])
    expect(store.rows[0]).toMatchObject({ messages: all, extract: taught })
    expect(advanced).toEqual([3])
  })

  it('records an empty extract without a model call or marker move when nothing is after the marker', async () => {
    const store = createMemoryCompactionStore()
    const extract = vi.fn(async () => taught)
    const advance = vi.fn(async () => {})

    await recordCompaction({
      store,
      userId: 'u1',
      language: 'tamil',
      dropped: [msg(1), msg(2)],
      summary: 'sum',
      extract,
      marker: 5,
      advanceMarker: advance,
    })

    expect(extract).not.toHaveBeenCalled()
    expect(advance).not.toHaveBeenCalled()
    expect(store.rows[0]).toMatchObject({ extract: { items: [] }, extractError: null })
    expect(await store.listUnextracted('u1', 'tamil', 5)).toHaveLength(0)
  })
})
