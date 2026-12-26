import type { SupabaseClient } from '@supabase/supabase-js'
import type { LanguageMemoryData } from './types'

export async function loadLanguageMemory(
  supabase: SupabaseClient,
  userId: string,
  language: string,
): Promise<LanguageMemoryData | null> {
  const { data } = await supabase
    .from('language_memory')
    .select('data')
    .eq('user_id', userId)
    .eq('language', language)
    .maybeSingle()
  return (data?.data as LanguageMemoryData | undefined) ?? null
}
