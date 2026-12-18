import { NextResponse } from 'next/server'
import { abandonSession } from '@/lang-app/practice/abandon'
import { createSupabasePracticeStore } from '@/lang-app/practice/store'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { sessionId?: unknown } | null
  if (typeof body?.sessionId !== 'string') return NextResponse.json({ error: 'sessionId required' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const status = await abandonSession(createSupabasePracticeStore(supabase), data.user.id, body.sessionId, Date.now())
  return NextResponse.json(status === 200 ? { ok: true } : { error: status === 404 ? 'Not found' : 'Session finished' }, { status })
}
