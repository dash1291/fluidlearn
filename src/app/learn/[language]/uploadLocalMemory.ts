import { lsGet, lsSet } from '@fluid/ui'
import { lastActivity } from '@/lang-app/memory/context'
import type { LanguageMemoryData } from '@/lang-app/memory/types'

const blobKey = (language: string) => `fluid_lang_${language}`
const uploadedKey = (language: string) => `fluid_lang_uploaded_${language}`

// A browser copy from before the server wrote memory is uploaded once, when it
// is newer than the server's; after that the browser copy is never read again.
export async function uploadLocalMemory(language: string, server: LanguageMemoryData | null): Promise<void> {
  if (lsGet<boolean>(uploadedKey(language))) return
  const local = lsGet<LanguageMemoryData>(blobKey(language))
  if (!local || (server && lastActivity(local) <= lastActivity(server))) return
  try {
    const res = await fetch('/api/learn/memory', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, data: local }),
    })
    if (res.ok) lsSet(uploadedKey(language), true)
  } catch {
    // tried again on the next visit
  }
}
