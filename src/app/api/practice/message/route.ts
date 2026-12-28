import { createAgentRoute } from '@fluid/ui'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { streamSimpleOpenAICompletions } from '@earendil-works/pi-ai/openai-completions'
import { TUTOR_MODEL } from '@/lang-app/models'
import { practicePromptFromParams } from '@/lang-app/practice/prompt'
import { createSupabaseCompactionStore } from '@/lang-app/practice/compactions'
import { promptFactsFor } from '@/lang-app/practice/promptFacts'
import { createSupabasePracticeStore } from '@/lang-app/practice/store'
import { createPracticeTools } from '@/lang-app/practice/tools'
import type { PracticeMessage } from '@/lang-app/practice/types'
import { loadLanguageMemory } from '@/lang-app/memory/server'
import { createClient } from '@/lib/supabase/server'

const userCache = new WeakMap<Request, Promise<{ id: string } | null>>()

function getUser(request: Request): Promise<{ id: string } | null> {
  let pending = userCache.get(request)
  if (!pending) {
    pending = createClient()
      .then((supabase) => supabase.auth.getUser())
      .then(({ data }) => (data.user ? { id: data.user.id } : null))
    userCache.set(request, pending)
  }
  return pending
}

async function store() {
  return createSupabasePracticeStore(await createClient())
}

export const POST = createAgentRoute({
  provider: 'openrouter',
  model: TUTOR_MODEL,
  streamFn: streamSimpleOpenAICompletions,
  buildSystemPrompt: practicePromptFromParams,
  buildTools: (params, send, answeredToolCallId) =>
    createPracticeTools(send, {
      language: params.language as string,
      sessionId: params.sessionId as string,
      store,
      getUserId: async () => {
        const { data } = await (await createClient()).auth.getUser()
        return data.user?.id ?? null
      },
      now: () => Date.now(),
      answeredToolCallId,
    }),
  loadHistory: async (params, request) => {
    const user = await getUser(request)
    if (!user) throw new Error('Not signed in.')
    const supabase = await createClient()
    const language = params.language as string
    const practiceStore = await store()
    const [session, facts, memory] = await Promise.all([
      practiceStore.getById(user.id, params.sessionId as string),
      Promise.all([
        createSupabaseCompactionStore(supabase).listForLanguage(user.id, language),
        practiceStore.listForLanguage(user.id, language),
      ]).catch((error) => {
        console.error('practice facts failed', error)
        return null
      }),
      loadLanguageMemory(supabase, user.id, language),
    ])
    params.userPreferences = memory?.userPreferences ?? null
    if (!session) throw new Error('Practice session not found.')
    params.declaredItems = session.items
    if (facts) params.practiceFacts = promptFactsFor({ compactions: facts[0], sessions: facts[1], session, now: Date.now() })
    return session.messages as unknown as AgentMessage[]
  },
  saveHistory: async (messages, params, request) => {
    const user = await getUser(request)
    if (!user) return
    await (await store()).saveMessages(user.id, params.sessionId as string, messages as unknown as PracticeMessage[])
  },
})
