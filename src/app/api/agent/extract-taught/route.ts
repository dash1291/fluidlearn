import { after } from 'next/server'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { createClient } from '@/lib/supabase/server'
import { createSupabaseCompactionStore, extractUnextracted, retryExtracts } from '@/lang-app/practice/compactions'
import { extractTaught } from '@/lang-app/practice/extractTaught'
import { markerAdvancer, readMarker } from '@/lang-app/practice/marker'

export const maxDuration = 300

export async function POST(request: Request) {
  const { language } = (await request.json().catch(() => ({}))) as { language?: unknown }
  if (typeof language !== 'string' || !language) {
    return Response.json({ error: 'language is required' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })

  const store = createSupabaseCompactionStore(supabase)
  after(() => retryExtracts({ store, userId: user.id, language, extract: extractTaught }))

  const { available, marker } = await readMarker(supabase, user.id, language)
  if (!available) return Response.json({ items: [] })

  const { data, error } = await supabase
    .from('conversation_history')
    .select('messages')
    .eq('user_id', user.id)
    .eq('language', language)
    .maybeSingle()
  if (error) return Response.json({ error: 'Could not read the history' }, { status: 500 })

  try {
    const items = await extractUnextracted({
      store,
      userId: user.id,
      language,
      messages: (data?.messages as AgentMessage[] | undefined) ?? [],
      marker,
      extract: extractTaught,
      advanceMarker: markerAdvancer(supabase, user.id, language),
    })
    return Response.json({ items })
  } catch (err) {
    console.error('Extracting what was taught failed', err)
    return Response.json({ error: 'Extraction failed' }, { status: 500 })
  }
}
