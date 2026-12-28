import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { buildMemoryContext } from '@/lang-app/memory/context'
import { loadLanguageMemory } from '@/lang-app/memory/server'
import { designRoadmap } from '@/lang-app/plan/designer'
import { parseDesignRequest } from '@/lang-app/plan/designRequest'
import { startRoadmap } from '@/lang-app/plan/designRun'
import { createSupabaseDesignStore } from '@/lang-app/plan/designStore'
import { createSupabaseSharedPlanStore, designRoadmapRequest } from '@/lang-app/plan/sharedPlans'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Designing a roadmap takes minutes; 300 is the Hobby plan ceiling.
export const maxDuration = 300

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { language?: unknown; request?: unknown } | null
  const language = typeof body?.language === 'string' ? getLanguage(body.language) : undefined
  if (!language) return NextResponse.json({ error: 'language required' }, { status: 400 })
  const rawRequest = body?.request && typeof body.request === 'object' ? { ...body.request, learnerContext: null } : body?.request
  const parsed = rawRequest === undefined ? null : parseDesignRequest(rawRequest)
  if (body?.request !== undefined && !parsed) return NextResponse.json({ error: 'invalid request' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const designRequest = parsed
    ? { ...parsed, learnerContext: buildMemoryContext(await loadLanguageMemory(supabase, data.user.id, language.code)) }
    : null
  const store = createSupabaseDesignStore(supabase)
  const admin = createAdminClient()
  const shared = admin ? createSupabaseSharedPlanStore(admin) : null
  const outcome = await startRoadmap(
    { store, design: designRoadmap, run: (who, req) => designRoadmapRequest({ design: store, shared, roadmap: designRoadmap }, who, req) },
    { userId: data.user.id, language: language.code, languageName: language.name },
    designRequest,
  )
  if (outcome === 'no-design') return NextResponse.json({ error: 'No plan design to retry' }, { status: 404 })
  if (outcome === 'not-failed') return NextResponse.json({ error: 'The plan design has not failed' }, { status: 409 })
  return NextResponse.json({ status: outcome === 'running' ? 'designing' : outcome })
}
