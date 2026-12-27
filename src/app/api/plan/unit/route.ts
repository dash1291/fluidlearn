import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { loadLanguageMemory } from '@/lang-app/memory/server'
import { expandUnit } from '@/lang-app/plan/designer'
import { runUnitDesign } from '@/lang-app/plan/designRun'
import { createSupabaseDesignStore } from '@/lang-app/plan/designStore'
import { createSupabaseSharedPlanStore, ensureUnit, sharedProfile } from '@/lang-app/plan/sharedPlans'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Designing one unit takes minutes; 300 is the Hobby plan ceiling.
export const maxDuration = 300

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { language?: unknown; unitId?: unknown } | null
  if (typeof body?.language !== 'string' || typeof body.unitId !== 'string') {
    return NextResponse.json({ error: 'language and unitId required' }, { status: 400 })
  }
  const language = getLanguage(body.language)
  if (!language) return NextResponse.json({ error: 'Unknown language' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const memory = await loadLanguageMemory(supabase, data.user.id, language.code)
  const admin = createAdminClient()
  const sharedStore = admin ? createSupabaseSharedPlanStore(admin) : null
  const outcome = await runUnitDesign(
    {
      store: createSupabaseDesignStore(supabase),
      expand: expandUnit,
      sharedUnit: sharedStore
        ? (origin, unitId) =>
            sharedProfile(origin)
              ? ensureUnit({ store: sharedStore, expand: expandUnit }, { language: language.code, ...origin }, unitId, language.name)
              : Promise.resolve(null)
        : undefined,
    },
    { userId: data.user.id, language: language.code, languageName: language.name },
    body.unitId,
    memory?.learningPlan ?? null,
  )
  return NextResponse.json({ status: outcome.status })
}
