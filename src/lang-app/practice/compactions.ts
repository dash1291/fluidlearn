import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { SUMMARY_PREFIX } from '@fluid/ui'

export const EXTRACT_KINDS = ['word', 'verb_form', 'phrase', 'pattern'] as const

export interface ExtractItem {
  kind: (typeof EXTRACT_KINDS)[number]
  text: string
  romanized?: string
  meaning: string
  note?: string
}

export interface CompactionExtract {
  items: ExtractItem[]
}

export interface CompactionRecord {
  createdAt: number
  extract: CompactionExtract | null
}

export interface CompactionRowInsert {
  userId: string
  language: string
  droppedKey: string
  messages: AgentMessage[]
  summary: string
  extract: CompactionExtract | null
  extractError: string | null
}

export interface CompactionStore {
  insert(row: CompactionRowInsert): Promise<void>
  listUnextracted(
    userId: string,
    language: string,
    limit: number,
  ): Promise<{ id: string; messages: AgentMessage[]; extractAttempts: number }[]>
  setExtract(userId: string, id: string, extract: CompactionExtract): Promise<void>
  markExtractFailed(userId: string, id: string, attempts: number, error: string): Promise<void>
  listForLanguage(userId: string, language: string): Promise<CompactionRecord[]>
}

const MAX_RETRIES_PER_RUN = 3

export function droppedKeyOf(dropped: AgentMessage[]): string {
  return createHash('sha256').update(JSON.stringify(dropped)).digest('hex')
}

function stripFence(text: string): string {
  const trimmed = text.trim()
  if (!trimmed.startsWith('```')) return text
  return trimmed.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '')
}

export function parseExtract(text: string): CompactionExtract {
  let parsed: unknown
  try {
    parsed = JSON.parse(stripFence(text))
  } catch {
    throw new Error('Extract is not valid JSON')
  }
  const items = (parsed as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) throw new Error('Extract has no items array')
  for (const item of items as Record<string, unknown>[]) {
    const optional = (v: unknown) => v === undefined || typeof v === 'string'
    if (
      !item ||
      !(EXTRACT_KINDS as readonly unknown[]).includes(item.kind) ||
      typeof item.text !== 'string' ||
      typeof item.meaning !== 'string' ||
      !optional(item.romanized) ||
      !optional(item.note)
    ) {
      throw new Error('Extract has an item with the wrong shape')
    }
  }
  return parsed as CompactionExtract
}

function timestampOf(m: AgentMessage): number | null {
  const ts = (m as { timestamp?: unknown }).timestamp
  return typeof ts === 'number' ? ts : null
}

function isSummaryMessage(m: AgentMessage): boolean {
  const { role, content } = m as { role?: string; content?: unknown }
  if (role !== 'user') return false
  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.filter((c) => c?.type === 'text').map((c) => c.text).join('')
        : ''
  return text.startsWith(SUMMARY_PREFIX)
}

export function messagesAfterMarker(messages: AgentMessage[], marker: number | null): AgentMessage[] {
  return messages.filter((m) => {
    if (isSummaryMessage(m)) return false
    if (marker === null) return true
    const ts = timestampOf(m)
    return ts !== null && ts > marker
  })
}

export function latestTimestamp(messages: AgentMessage[]): number | null {
  let latest: number | null = null
  for (const m of messages) {
    const ts = timestampOf(m)
    if (ts !== null && (latest === null || ts > latest)) latest = ts
  }
  return latest
}

type ExtractFn = (messages: AgentMessage[]) => Promise<CompactionExtract>

async function tryExtract(
  extract: ExtractFn,
  messages: AgentMessage[],
): Promise<{ extract: CompactionExtract | null; extractError: string | null }> {
  try {
    return { extract: await extract(messages), extractError: null }
  } catch (err) {
    return { extract: null, extractError: err instanceof Error ? err.message : String(err) }
  }
}

export async function recordCompaction(args: {
  store: CompactionStore
  userId: string
  language: string
  dropped: AgentMessage[]
  summary: string
  extract: ExtractFn
  marker?: number | null
  advanceMarker?: (through: number) => Promise<void>
}): Promise<void> {
  const { store, userId, language, dropped, summary } = args

  const fresh = messagesAfterMarker(dropped, args.marker ?? null)
  const { extract, extractError } =
    fresh.length === 0 ? { extract: { items: [] }, extractError: null } : await tryExtract(args.extract, fresh)

  await store.insert({
    userId,
    language,
    droppedKey: droppedKeyOf(dropped),
    messages: dropped,
    summary,
    extract,
    extractError,
  })

  const through = latestTimestamp(fresh)
  if (through !== null) await args.advanceMarker?.(through)
}

export async function extractUnextracted(args: {
  store: CompactionStore
  userId: string
  language: string
  messages: AgentMessage[]
  marker: number | null
  extract: ExtractFn
  advanceMarker: (through: number) => Promise<void>
}): Promise<ExtractItem[]> {
  const { store, userId, language } = args
  const fresh = messagesAfterMarker(args.messages, args.marker)
  if (fresh.length === 0) return []

  const { extract, extractError } = await tryExtract(args.extract, fresh)
  await store.insert({
    userId,
    language,
    droppedKey: droppedKeyOf(fresh),
    messages: fresh,
    summary: '',
    extract,
    extractError,
  })

  const through = latestTimestamp(fresh)
  if (through !== null) await args.advanceMarker(through)
  return extract?.items ?? []
}

export async function retryExtracts(args: {
  store: CompactionStore
  userId: string
  language: string
  extract: (messages: AgentMessage[]) => Promise<CompactionExtract>
}): Promise<void> {
  const { store, userId, language } = args
  try {
    for (const row of await store.listUnextracted(userId, language, MAX_RETRIES_PER_RUN)) {
      try {
        await store.setExtract(userId, row.id, await args.extract(row.messages))
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        await store.markExtractFailed(userId, row.id, row.extractAttempts + 1, message)
      }
    }
  } catch (err) {
    console.error('Retrying compaction extracts failed', err)
  }
}

export function createSupabaseCompactionStore(supabase: SupabaseClient): CompactionStore {
  return {
    async insert(row) {
      const { error } = await supabase.from('learn_compactions').upsert(
        {
          user_id: row.userId,
          language: row.language,
          dropped_key: row.droppedKey,
          messages: row.messages,
          summary: row.summary,
          extract: row.extract,
          extract_error: row.extractError,
        },
        { onConflict: 'user_id,language,dropped_key', ignoreDuplicates: true },
      )
      if (error) throw new Error(error.message)
    },

    async listUnextracted(userId, language, limit) {
      const { data, error } = await supabase
        .from('learn_compactions')
        .select('id, messages, extract_attempts')
        .eq('user_id', userId)
        .eq('language', language)
        .is('extract', null)
        .order('extract_attempts', { ascending: true })
        .order('created_at', { ascending: true })
        .limit(limit)
      if (error) throw new Error(error.message)
      return (data ?? []).map((r) => ({
        id: r.id as string,
        messages: r.messages as AgentMessage[],
        extractAttempts: r.extract_attempts as number,
      }))
    },

    async setExtract(userId, id, extract) {
      const { error } = await supabase
        .from('learn_compactions')
        .update({ extract, extract_error: null })
        .eq('user_id', userId)
        .eq('id', id)
      if (error) throw new Error(error.message)
    },

    async markExtractFailed(userId, id, attempts, error) {
      const { error: updateError } = await supabase
        .from('learn_compactions')
        .update({ extract_attempts: attempts, extract_error: error })
        .eq('user_id', userId)
        .eq('id', id)
      if (updateError) throw new Error(updateError.message)
    },

    async listForLanguage(userId, language) {
      const { data, error } = await supabase
        .from('learn_compactions')
        .select('created_at, extract')
        .eq('user_id', userId)
        .eq('language', language)
        .order('created_at', { ascending: true })
      if (error) throw new Error(error.message)
      return (data ?? []).map((r) => ({
        createdAt: Date.parse(r.created_at as string),
        extract: (r.extract as CompactionExtract | null) ?? null,
      }))
    },
  }
}

export function createMemoryCompactionStore(): CompactionStore & {
  rows: (CompactionRowInsert & { id: string; createdAt: number; extractAttempts: number })[]
  failInsert: boolean
  failList: boolean
} {
  const rows: (CompactionRowInsert & { id: string; createdAt: number; extractAttempts: number })[] = []
  return {
    rows,
    failInsert: false,
    failList: false,
    async insert(row) {
      if (this.failInsert) throw new Error('insert failed')
      const exists = rows.some(
        (r) => r.userId === row.userId && r.language === row.language && r.droppedKey === row.droppedKey,
      )
      if (!exists) rows.push({ ...row, id: crypto.randomUUID(), createdAt: rows.length, extractAttempts: 0 })
    },
    async listUnextracted(userId, language, limit) {
      if (this.failList) throw new Error('list failed')
      return rows
        .filter((r) => r.userId === userId && r.language === language && r.extract === null)
        .sort((a, b) => a.extractAttempts - b.extractAttempts || a.createdAt - b.createdAt)
        .slice(0, limit)
        .map((r) => ({ id: r.id, messages: r.messages, extractAttempts: r.extractAttempts }))
    },
    async setExtract(userId, id, extract) {
      const row = rows.find((r) => r.userId === userId && r.id === id)
      if (row) row.extract = extract
    },
    async markExtractFailed(userId, id, attempts, error) {
      const row = rows.find((r) => r.userId === userId && r.id === id)
      if (row) {
        row.extractAttempts = attempts
        row.extractError = error
      }
    },
    async listForLanguage(userId, language) {
      return rows
        .filter((r) => r.userId === userId && r.language === language)
        .map((r) => ({ createdAt: r.createdAt, extract: r.extract }))
    },
  }
}
