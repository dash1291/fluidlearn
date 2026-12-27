import type { SupabaseClient } from '@supabase/supabase-js'
import type { LanguageMemoryData } from './types'
import { emptyMemoryData } from './progress'

// Applies a change to the learner's row; resolves once it is written.
export type MemoryWriter = (change: (data: LanguageMemoryData) => LanguageMemoryData | null) => Promise<unknown>

// Throws on a query error, so a failed read is never taken for a missing row.
export async function readLanguageMemory(
  supabase: SupabaseClient,
  userId: string,
  language: string,
): Promise<LanguageMemoryData | null> {
  const { data, error } = await supabase
    .from('language_memory')
    .select('data')
    .eq('user_id', userId)
    .eq('language', language)
    .maybeSingle()
  if (error) throw new Error(`Reading language memory failed: ${error.message}`)
  return (data?.data as LanguageMemoryData | undefined) ?? null
}

export async function loadLanguageMemory(
  supabase: SupabaseClient,
  userId: string,
  language: string,
): Promise<LanguageMemoryData | null> {
  return readLanguageMemory(supabase, userId, language).catch(() => null)
}

export async function updateLanguageMemory(
  supabase: SupabaseClient,
  userId: string,
  language: string,
  change: (data: LanguageMemoryData) => LanguageMemoryData | null,
): Promise<LanguageMemoryData> {
  const current = (await readLanguageMemory(supabase, userId, language)) ?? emptyMemoryData()
  const next = change(current)
  if (!next) return current
  await saveLanguageMemory(supabase, userId, language, next)
  return next
}

export async function saveLanguageMemory(
  supabase: SupabaseClient,
  userId: string,
  language: string,
  data: LanguageMemoryData,
): Promise<void> {
  const { error } = await supabase
    .from('language_memory')
    .upsert({ user_id: userId, language, data }, { onConflict: 'user_id,language' })
  if (error) throw new Error(`Saving language memory failed: ${error.message}`)
}

// Writes made in one request run one after another, so two tool calls of the
// same turn do not read the same row and overwrite each other.
export function serialMemoryWriter(supabase: SupabaseClient, userId: string, language: string): MemoryWriter {
  let tail: Promise<unknown> = Promise.resolve()
  return change => {
    const run = tail.then(() => updateLanguageMemory(supabase, userId, language, change))
    tail = run.catch(() => {})
    return run
  }
}
