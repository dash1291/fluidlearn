import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { designRoadmap } from '@/lang-app/plan/designer'
import { runRoadmapDesign } from '@/lang-app/plan/designRun'
import { createSupabaseDesignStore, effectiveStatus } from '@/lang-app/plan/designStore'
import { createClient } from '@/lib/supabase/server'

// Designing a roadmap takes minutes; 300 is the Hobby plan ceiling.
export const maxDuration = 300

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { language?: unknown } | null
  const language = typeof body?.language === 'string' ? getLanguage(body.language) : undefined
  if (!language) return NextResponse.json({ error: 'language required' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const store = createSupabaseDesignStore(supabase)
  const design = await store.getDesign(data.user.id, language.code)
  if (!design) return NextResponse.json({ error: 'No plan design to retry' }, { status: 404 })
  if (effectiveStatus(design, Date.now()) !== 'failed') {
    return NextResponse.json({ error: 'The plan design has not failed' }, { status: 409 })
  }

  const roadmap = await runRoadmapDesign(
    { store, design: designRoadmap },
    { userId: data.user.id, language: language.code, languageName: language.name },
    design.request,
  )
  return NextResponse.json({ status: roadmap ? 'roadmap' : 'failed' })
}
