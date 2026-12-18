import type { SupabaseClient } from '@supabase/supabase-js'

export async function readMarker(
  supabase: SupabaseClient,
  userId: string,
  language: string,
): Promise<{ available: boolean; marker: number | null }> {
  const { data, error } = await supabase
    .from('conversation_history')
    .select('extracted_through_ts')
    .eq('user_id', userId)
    .eq('language', language)
    .maybeSingle()
  if (error) {
    console.error('Reading extracted_through_ts failed', error.message)
    return { available: false, marker: null }
  }
  const value = data?.extracted_through_ts
  return { available: true, marker: typeof value === 'number' ? value : value == null ? null : Number(value) }
}

export function markerAdvancer(supabase: SupabaseClient, userId: string, language: string) {
  return async (through: number) => {
    const { error } = await supabase
      .from('conversation_history')
      .update({ extracted_through_ts: through })
      .eq('user_id', userId)
      .eq('language', language)
    if (error) throw new Error(error.message)
  }
}
