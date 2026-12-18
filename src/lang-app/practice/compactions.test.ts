import { describe, expect, it } from 'vitest'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { createMemoryCompactionStore, parseExtract, recordCompaction, retryExtracts } from './compactions'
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

  it('does not retry a row that has used 3 attempts', async () => {
    const store = createMemoryCompactionStore()
    await record(store, failing)
    store.rows[0].extractAttempts = 3
    let calls = 0

    await retry(store, async () => {
      calls++
      return taught
    })

    expect(calls).toBe(0)
    expect(store.rows[0].extract).toBeNull()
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
