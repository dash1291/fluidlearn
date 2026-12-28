import { completeSimple } from '@earendil-works/pi-ai'
import { UTILITY_MODEL } from '@/lang-app/models'
import { NextResponse } from 'next/server'
import { updatePreferences } from '@/lang-app/memory/progress'
import { loadLanguageMemory, updateLanguageMemory } from '@/lang-app/memory/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const { newMessages, languageName, language } = await request.json()

  const learner = typeof language === 'string' && language ? { id: user.id, language } : null
  const existingPreferences = learner
    ? (await loadLanguageMemory(supabase, learner.id, learner.language))?.userPreferences ?? null
    : null

  // Pull user text from the new turn only
  const userTexts: string[] = (newMessages as unknown[])
    .filter((m): m is { role: string; content: unknown } => typeof m === 'object' && m !== null && 'role' in m)
    .filter(m => m.role === 'user')
    .map(m => {
      const c = m.content
      if (typeof c === 'string') return c
      if (Array.isArray(c)) {
        return c
          .filter((b): b is { type: string; text: string } => b?.type === 'text')
          .map(b => b.text)
          .join('')
      }
      return ''
    })
    .filter(t => t && t !== '__lesson_start__')

  if (userTexts.length === 0) {
    return Response.json({ preferences: existingPreferences ?? null })
  }

  const existing = existingPreferences
    ? `Current preferences:\n${existingPreferences}\n\n`
    : ''

  const prompt = `${existing}New messages from the learner in a ${languageName} lesson:
${userTexts.map(t => `- "${t}"`).join('\n')}

Extract any lasting style preferences the learner expressed — things like script/transliteration choices, formality level, topic interests, pacing. Ignore temporary requests (skip this, go back, etc.).

Return a concise bullet list of ALL current preferences (merging old and new). If nothing changed and there are no current preferences, return an empty string.`

  try {
    const response = await completeSimple(UTILITY_MODEL, {
      messages: [{ role: 'user', content: prompt, timestamp: Date.now() }],
    }, { maxTokens: 200 })
    if (response.stopReason === 'error') {
      throw new Error((response as { errorMessage?: string }).errorMessage ?? 'unknown error')
    }

    const text = response.content
      .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
      .map(b => b.text)
      .join('')
      .trim()

    if (learner && text && text !== existingPreferences) {
      await updateLanguageMemory(supabase, learner.id, learner.language, data => updatePreferences(data, text)).catch(err =>
        console.error('Saving preferences failed:', err),
      )
    }
    return Response.json({ preferences: text || null })
  } catch (err) {
    console.error('Failed to extract preferences:', err)
    return Response.json({ error: 'Preference extraction failed' }, { status: 500 })
  }
}
