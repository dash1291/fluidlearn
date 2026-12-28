import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { loadPracticeBootstrap } from '@/lang-app/practice/bootstrap'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { language?: unknown } | null
  const language = typeof body?.language === 'string' ? body.language : null
  if (!language || !getLanguage(language)) return NextResponse.json({ error: 'Unsupported language' }, { status: 400 })
  try {
    const bootstrap = await loadPracticeBootstrap(supabase, data.user.id, language)
    if (!bootstrap) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
    return NextResponse.json(bootstrap)
  } catch (err) {
    console.error('Loading the practice session failed:', err)
    return NextResponse.json({ error: 'Could not load Practice' }, { status: 500 })
  }
}
