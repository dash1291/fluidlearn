import type { LanguageMemoryStore } from './store'

export const TUTOR_GRADED_TOOLS = new Set(['show_fill_blank', 'show_translation', 'show_multiple_choice', 'show_arrange'])

interface Answered {
  toolName: string
  input: Record<string, unknown>
  result: Record<string, unknown>
}

export interface Verdict {
  correct: boolean
  cardToolCallId: string
}

// Tutor-graded cards are scored when the tutor's verdict for that card's own id arrives, once per card.
export function createVerdictRecorder(store: Pick<LanguageMemoryStore, 'recordExerciseResult'>) {
  const waiting = new Map<string, Answered>()
  const done = new Set<string>()

  return {
    answered(toolName: string, input: Record<string, unknown>, result: unknown): void {
      if (!TUTOR_GRADED_TOOLS.has(toolName)) {
        store.recordExerciseResult(toolName, input, result)
        return
      }
      const fields = result && typeof result === 'object' ? (result as Record<string, unknown>) : {}
      const id = fields.toolCallId
      if (typeof id === 'string' && !done.has(id)) waiting.set(id, { toolName, input, result: fields })
    },
    verdict({ correct, cardToolCallId }: Verdict): void {
      if (done.has(cardToolCallId)) return
      const card = waiting.get(cardToolCallId)
      if (!card) return
      waiting.delete(cardToolCallId)
      done.add(cardToolCallId)
      store.recordExerciseResult(card.toolName, card.input, { ...card.result, is_correct: correct })
    },
  }
}
