import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { loadLearnBootstrap } from '@/lang-app/learn/bootstrap'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const language = params.get('language')
  if (!language || !getLanguage(language)) return NextResponse.json({ error: 'Unsupported language' }, { status: 400 })
  try {
    const bootstrap = await loadLearnBootstrap(supabase, data.user.id, language, params.get('practiceSession') ?? undefined)
    return NextResponse.json(bootstrap)
  } catch (err) {
    console.error('Loading the learn bootstrap failed:', err)
    return NextResponse.json({ error: 'Could not load Learn' }, { status: 500 })
  }
}
