import { serializeForSummary } from '@fluid/ui'
import type { AgentMessage } from '@earendil-works/pi-agent-core'
import { completeSimple, getEnvApiKey } from '@earendil-works/pi-ai'
import { UTILITY_MODEL } from '@/lang-app/models'
import { parseExtract } from './compactions'

// The first compaction of a history that grew before compaction existed can
// exceed the summarizer's context; the oldest part is dropped to fit.
export const MAX_SUMMARY_INPUT_CHARS = 200_000

const EXTRACT_SYSTEM_PROMPT = `You read a stretch of a conversation between a language learner and their AI tutor and list what it taught. List every word, verb form, phrase and grammar pattern the tutor taught or the learner practised in it, each with its meaning.

Output only JSON in this shape: { "items": [{ "kind": "word" | "verb_form" | "phrase" | "pattern", "text": string, "romanized"?: string, "meaning": string, "note"?: string }] }

- For a verb form, say tense and person in the meaning, for example "went (past, I)".
- Write text in the learner's preferred script, and add romanized when the tutor gave a romanization.
- When the tutor corrected an earlier item, list the corrected one and mention the correction in note.
- Do not invent items that are not in the conversation.`

export async function extractTaught(messages: AgentMessage[]) {
  const promptText = `<conversation>\n${serializeForSummary(messages).slice(-MAX_SUMMARY_INPUT_CHARS)}\n</conversation>\n\nList what this conversation taught, following the system instructions.`
  const response = await completeSimple(
    UTILITY_MODEL,
    {
      systemPrompt: EXTRACT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: [{ type: 'text', text: promptText }], timestamp: Date.now() }],
    },
    { maxTokens: 16000, apiKey: getEnvApiKey('anthropic') },
  )
  if (response.stopReason === 'error') {
    throw new Error(`Extraction failed: ${(response as { errorMessage?: string }).errorMessage ?? 'unknown error'}`)
  }
  if (response.stopReason === 'length') throw new Error('Extraction cut off at the output limit')
  return parseExtract(
    response.content
      .filter((c): c is { type: 'text'; text: string } => c.type === 'text')
      .map(c => c.text)
      .join('\n'),
  )
}
