import { after } from 'next/server'
import { createAgentRoute } from '@fluid/ui'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { completeSimple, getEnvApiKey } from '@earendil-works/pi-ai'
import { streamSimpleOpenAICompletions } from '@earendil-works/pi-ai/openai-completions'
import { getSystemPrompt } from '@/lang-app/system-prompt'
import { createLanguageTools } from '@/lang-app/tools/piDefinitions'
import { createLearnVerdictTool } from '@/lang-app/tools/learnVerdict'
import { TUTOR_MODEL, UTILITY_MODEL } from '@/lang-app/models'
import { buildMemoryContext } from '@/lang-app/memory/context'
import { loadLanguageMemory, serialMemoryWriter, updateLanguageMemory } from '@/lang-app/memory/server'
import type { MemoryWriter } from '@/lang-app/memory/server'
import { answeredCard, applyAnswer, applyPlanProgress, touchSession } from '@/lang-app/memory/progress'
import type { AnsweredCard } from '@/lang-app/memory/progress'
import type { LanguageMemoryData, LearningPlan } from '@/lang-app/memory/types'
import { verbReferenceFor } from '@/lang-app/reference/verb-reference'
import { createClient } from '@/lib/supabase/server'
import { markerAdvancer, readMarker } from '@/lang-app/practice/marker'
import { MAX_SUMMARY_INPUT_CHARS, extractTaught } from '@/lang-app/practice/extractTaught'
import { loadPracticeAreasBlock } from '@/lang-app/practice/areas'
import { createSupabasePracticeStore } from '@/lang-app/practice/store'
import { createSupabaseDesignStore } from '@/lang-app/plan/designStore'
import {
  createSupabaseCompactionStore,
  recordCompaction,
  retryExtracts,
} from '@/lang-app/practice/compactions'

const SUMMARY_SYSTEM_PROMPT = `You summarize the older part of a conversation between a language learner and their AI tutor, so the tutor can continue without it. The tutor separately receives the learner's roadmap, the current unit's phrases and rules, and their vocabulary record, so leave all of that out.

Keep, briefly:
- where the lesson stands: what was just practised and what the tutor intended to do next
- what the learner finds hard, described in English (for example "drops the dative suffix"), and what they handle easily
- preferences and personal details the learner stated: script or romanisation, pace, who they want to speak with
- anything the tutor promised to come back to

Do not list vocabulary or example sentences, and do not write words in the target language unless the learner's exact mistake cannot be described without them; when you must, copy them exactly as they appear. Do not continue the conversation or answer anything in it. Output only the summary.`

async function summarizeHistory(
  conversationText: string,
  previousSummary: string | null,
): Promise<string> {
  const promptText =
    `<conversation>\n${conversationText.slice(-MAX_SUMMARY_INPUT_CHARS)}\n</conversation>\n\n` +
    (previousSummary ? `<previous-summary>\n${previousSummary}\n</previous-summary>\n\n` : '') +
    'Summarize the conversation above following the system instructions. If a previous summary is present, merge it with the newer turns into a single updated summary.'
  const response = await completeSimple(
    UTILITY_MODEL,
    {
      systemPrompt: SUMMARY_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: promptText }], timestamp: Date.now() }],
    },
    { maxTokens: 1024, apiKey: getEnvApiKey('anthropic') },
  )
  if (response.stopReason === 'error') {
    throw new Error(`Summarization failed: ${(response as { errorMessage?: string }).errorMessage ?? 'unknown error'}`)
  }
  return response.content
    .filter((c): c is { type: 'text'; text: string } => c.type === 'text')
    .map(c => c.text)
    .join('\n')
}

// Reuse one auth lookup across loadHistory and saveHistory in the same request.
const userCache = new WeakMap<Request, Promise<{ id: string } | null>>()

function getUser(request: Request): Promise<{ id: string } | null> {
  let pending = userCache.get(request)
  if (!pending) {
    pending = createClient()
      .then(supabase => supabase.auth.getUser())
      .then(({ data }) => (data.user ? { id: data.user.id } : null))
    userCache.set(request, pending)
  }
  return pending
}

// loadHistory runs before buildSystemPrompt and sees the same params object.
const practiceAreas = new WeakMap<object, string>()
const learnerMemory = new WeakMap<
  object,
  { memoryContext: string | null; plan: LearningPlan | null; memory: MemoryWriter; answered: AnsweredCard | null }
>()
// createAgentRoute takes the submitted tool result out of the params, so it is read from a copy of the request.
const submittedResults = new WeakMap<Request, unknown>()

export const maxDuration = 300

const route = createAgentRoute({
  provider: 'openrouter',
  model: TUTOR_MODEL,
  streamFn: streamSimpleOpenAICompletions,
  buildSystemPrompt: (params) =>
    getSystemPrompt(
      params.language as string,
      params.languageName as string,
      learnerMemory.get(params)?.memoryContext ?? null,
      verbReferenceFor(params.language as string),
      practiceAreas.get(params) ?? null,
    ),
  buildTools: (params, send, answeredToolCallId) => [
    ...createLanguageTools(send, {
      language: params.language as string | undefined,
      plan: learnerMemory.get(params)?.plan,
      memory: learnerMemory.get(params)?.memory,
    }),
    createLearnVerdictTool(send, answeredToolCallId, memoryFor(params)),
  ],
  loadHistory: async (params, request) => {
    delete params.memoryContext
    delete params.plan
    const user = await getUser(request)
    if (!user) return null
    const supabase = await createClient()
    if (typeof params.practiceSessionId === 'string') {
      const block = await loadPracticeAreasBlock(
        createSupabasePracticeStore(supabase),
        user.id,
        params.practiceSessionId,
      )
      if (block) practiceAreas.set(params, block)
    }
    const language = params.language as string
    const { data } = await supabase
      .from('conversation_history')
      .select('messages')
      .eq('user_id', user.id)
      .eq('language', language)
      .maybeSingle()
    const history = (data?.messages as AgentMessage[]) ?? []

    // A result already in the stored history was applied by an earlier request; a replay writes nothing.
    const submitted = answeredCard(history, submittedResults.get(request))
    const answered =
      submitted &&
      !history.some(m => (m as { role?: string; toolCallId?: string }).role === 'toolResult' && (m as { toolCallId?: string }).toolCallId === submitted.toolCallId)
        ? submitted
        : null
    const designed =
      answered?.toolName === 'update_learning_plan' && answered.details.accepted === true
        ? await createSupabaseDesignStore(supabase).listUnits(user.id, language).catch(() => [])
        : []

    // The context is built before this turn counts as a session, so "days since last session" is real.
    let contextData: LanguageMemoryData | null = null
    const now = Date.now()
    try {
      await updateLanguageMemory(supabase, user.id, language, current => {
        let next = current
        if (answered) {
          const changed =
            answered.toolName === 'update_learning_plan'
              ? answered.details.accepted === true
                ? applyPlanProgress(
                    current,
                    answered.input,
                    unitId => designed.find(u => u.unitId === unitId && u.status === 'ready')?.detail ?? null,
                    now,
                  )
                : null
              : applyAnswer(current, answered, now)
          if (changed) next = changed
        }
        contextData = next
        return touchSession(next, now)
      })
    } catch (err) {
      console.error('Updating language memory failed:', err)
      contextData ??= await loadLanguageMemory(supabase, user.id, language)
    }
    learnerMemory.set(params, {
      memoryContext: buildMemoryContext(contextData),
      plan: (contextData as LanguageMemoryData | null)?.learningPlan ?? null,
      memory: serialMemoryWriter(supabase, user.id, language),
      answered,
    })
    return history
  },
  saveHistory: async (messages, params, request) => {
    const user = await getUser(request)
    if (!user) return
    const supabase = await createClient()
    await supabase.from('conversation_history').upsert(
      {
        user_id: user.id,
        language: params.language as string,
        messages,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,language' },
    )
  },
  compaction: (params, request) => ({
    summarize: summarizeHistory,
    contextWindow: 30_000,
    reserveTokens: 0,
    keepRecentTokens: 10_000,
    onCompact: async ({ dropped, summary }) => {
      const user = await getUser(request)
      if (!user) throw new Error('No user to save the compaction for')
      const supabase = await createClient()
      const store = createSupabaseCompactionStore(supabase)
      const language = params.language as string
      const { available, marker } = await readMarker(supabase, user.id, language)
      await recordCompaction({
        store,
        userId: user.id,
        language,
        dropped,
        summary,
        extract: extractTaught,
        marker,
        advanceMarker: available
          ? (through) => markerAdvancer(supabase, user.id, language)(through).catch((err) => console.error('Advancing extracted_through_ts failed', err))
          : undefined,
      })
      after(() => retryExtracts({ store, userId: user.id, language, extract: extractTaught }))
    },
  }),
})

function memoryFor(params: object) {
  const learner = learnerMemory.get(params)
  return learner ? { card: learner.answered, memory: learner.memory } : undefined
}

export async function POST(request: Request): Promise<Response> {
  if (!(await getUser(request))) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const body = await request.clone().json().catch(() => null)
  if (body?.toolResult) submittedResults.set(request, body.toolResult)
  return route(request)
}
