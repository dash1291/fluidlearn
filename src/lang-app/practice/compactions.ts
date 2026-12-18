import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { AgentMessage } from '@earendil-works/pi-agent-core'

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
  listUnextracted(userId: string, language: string, limit: number): Promise<{ id: string; messages: AgentMessage[] }[]>
  setExtract(userId: string, id: string, extract: CompactionExtract): Promise<void>
  listForLanguage(userId: string, language: string): Promise<CompactionRecord[]>
}

export const MAX_EXTRACT_RETRIES = 3

export function droppedKeyOf(dropped: AgentMessage[]): string {
  return createHash('sha256').update(JSON.stringify(dropped)).digest('hex')
}

export function parseExtract(text: string): CompactionExtract {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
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

export async function recordCompaction(args: {
  store: CompactionStore
  userId: string
  language: string
  dropped: AgentMessage[]
  summary: string
  extract: (messages: AgentMessage[]) => Promise<CompactionExtract>
}): Promise<void> {
  const { store, userId, language, dropped, summary } = args

  for (const row of await store.listUnextracted(userId, language, MAX_EXTRACT_RETRIES)) {
    try {
      await store.setExtract(userId, row.id, await args.extract(row.messages))
    } catch {
      continue
    }
  }

  let extract: CompactionExtract | null = null
  let extractError: string | null = null
  try {
    extract = await args.extract(dropped)
  } catch (err) {
    extractError = err instanceof Error ? err.message : String(err)
  }

  await store.insert({
    userId,
    language,
    droppedKey: droppedKeyOf(dropped),
    messages: dropped,
    summary,
    extract,
    extractError,
  })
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
        .select('id, messages')
        .eq('user_id', userId)
        .eq('language', language)
        .is('extract', null)
        .order('created_at', { ascending: true })
        .limit(limit)
      if (error) throw new Error(error.message)
      return (data ?? []) as { id: string; messages: AgentMessage[] }[]
    },

    async setExtract(userId, id, extract) {
      const { error } = await supabase
        .from('learn_compactions')
        .update({ extract, extract_error: null })
        .eq('user_id', userId)
        .eq('id', id)
      if (error) throw new Error(error.message)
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
  rows: (CompactionRowInsert & { id: string; createdAt: number })[]
  failInsert: boolean
} {
  const rows: (CompactionRowInsert & { id: string; createdAt: number })[] = []
  return {
    rows,
    failInsert: false,
    async insert(row) {
      if (this.failInsert) throw new Error('insert failed')
      const exists = rows.some(
        (r) => r.userId === row.userId && r.language === row.language && r.droppedKey === row.droppedKey,
      )
      if (!exists) rows.push({ ...row, id: crypto.randomUUID(), createdAt: rows.length })
    },
    async listUnextracted(userId, language, limit) {
      return rows
        .filter((r) => r.userId === userId && r.language === language && r.extract === null)
        .slice(0, limit)
        .map((r) => ({ id: r.id, messages: r.messages }))
    },
    async setExtract(userId, id, extract) {
      const row = rows.find((r) => r.userId === userId && r.id === id)
      if (row) row.extract = extract
    },
    async listForLanguage(userId, language) {
      return rows
        .filter((r) => r.userId === userId && r.language === language)
        .map((r) => ({ createdAt: r.createdAt, extract: r.extract }))
    },
  }
}
