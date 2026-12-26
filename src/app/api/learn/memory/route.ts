import { NextResponse } from 'next/server'
import { getLanguage } from '@/lang-app/config'
import { lastActivity } from '@/lang-app/memory/context'
import { readLanguageMemory, saveLanguageMemory } from '@/lang-app/memory/server'
import type { LanguageMemoryData } from '@/lang-app/memory/types'
import { createClient } from '@/lib/supabase/server'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function isMemoryData(v: unknown): v is LanguageMemoryData {
  if (!isRecord(v)) return false
  return (
    typeof v.sessionCount === 'number' &&
    (v.lastSessionDate === null || typeof v.lastSessionDate === 'number') &&
    typeof v.totalExercises === 'number' &&
    typeof v.totalCorrect === 'number' &&
    typeof v.inferredLevel === 'string' &&
    isRecord(v.words) &&
    (v.userPreferences === null || typeof v.userPreferences === 'string') &&
    typeof v.totalStudyTimeSeconds === 'number' &&
    (v.learningPlan === null || isRecord(v.learningPlan)) &&
    (v.vocabulary === undefined || isRecord(v.vocabulary))
  )
}

async function signedIn() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  return { supabase, user: data.user }
}

export async function GET(request: Request) {
  const language = new URL(request.url).searchParams.get('language')
  const { supabase, user } = await signedIn()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (!language || !getLanguage(language)) return NextResponse.json({ error: 'Unknown language' }, { status: 400 })
  try {
    return NextResponse.json(await readLanguageMemory(supabase, user.id, language))
  } catch (err) {
    console.error('Reading the learner memory failed:', err)
    return NextResponse.json({ error: 'Could not read the memory' }, { status: 500 })
  }
}

// The one-time upload of a browser copy: accepted only when it is strictly
// newer than the row, or the row is missing.
export async function PUT(request: Request) {
  const { supabase, user } = await signedIn()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { language?: unknown; data?: unknown } | null
  if (typeof body?.language !== 'string' || !getLanguage(body.language)) {
    return NextResponse.json({ error: 'Unknown language' }, { status: 400 })
  }
  if (!isMemoryData(body.data)) return NextResponse.json({ error: 'Invalid memory data' }, { status: 400 })
  try {
    const row = await readLanguageMemory(supabase, user.id, body.language)
    if (row && lastActivity(body.data) <= lastActivity(row)) return NextResponse.json({ accepted: false })
    await saveLanguageMemory(supabase, user.id, body.language, body.data)
    return NextResponse.json({ accepted: true })
  } catch (err) {
    console.error('Uploading the learner memory failed:', err)
    return NextResponse.json({ error: 'Could not save the memory' }, { status: 500 })
  }
}
