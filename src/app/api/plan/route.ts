import { NextResponse } from 'next/server'
import { planDesignState } from '@/lang-app/plan/designRun'
import { createSupabaseDesignStore } from '@/lang-app/plan/designStore'
import { applyDesign } from '@/lang-app/plan/applyDesign'
import { updateLanguageMemory } from '@/lang-app/memory/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const language = new URL(request.url).searchParams.get('language')
  if (!language) return NextResponse.json({ error: 'language required' }, { status: 400 })
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const store = createSupabaseDesignStore(supabase)
  try {
    const [design, units] = await Promise.all([
      store.getDesign(data.user.id, language),
      store.listUnits(data.user.id, language),
    ])
    const state = planDesignState(design, units, Date.now())
    try {
      await updateLanguageMemory(supabase, data.user.id, language, memory => applyDesign(memory, state))
    } catch (err) {
      console.error('Applying the plan design to the learner memory failed:', err)
    }
    return NextResponse.json(state)
  } catch (err) {
    console.error('Loading the plan design failed:', err)
    return NextResponse.json({ error: 'Could not load the plan design' }, { status: 500 })
  }
}
