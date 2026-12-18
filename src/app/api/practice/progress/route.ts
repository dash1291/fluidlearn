import { NextResponse } from 'next/server'
import { readProgress } from '@/lang-app/practice/progress'
import { createSupabasePracticeStore } from '@/lang-app/practice/store'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get('sessionId')
  if (!sessionId) return NextResponse.json({ error: 'sessionId required' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const progress = await readProgress(createSupabasePracticeStore(supabase), data.user.id, sessionId)
  if (!progress) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(progress)
}
