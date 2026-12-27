import { Type } from '@earendil-works/pi-ai'
import type { AgentTool } from '@earendil-works/pi-agent-core'
import { TUTOR_GRADED_TOOLS, recordExerciseResult } from '@/lang-app/memory/progress'
import type { AnsweredCard } from '@/lang-app/memory/progress'
import type { MemoryWriter } from '@/lang-app/memory/server'

export const LEARN_VERDICT_TOOL = 'record_answer_result'

export interface VerdictRecording {
  card: AnsweredCard | null
  memory: MemoryWriter
}

// A tutor-graded card is scored when the tutor's verdict for that card's own id arrives, once per card.
export function createLearnVerdictTool(
  send: (event: object) => void,
  answeredToolCallId?: string,
  recording?: VerdictRecording,
): AgentTool<any> {
  let scored = false
  return {
    name: LEARN_VERDICT_TOOL,
    label: 'Record answer result',
    description:
      'Record your verdict on the learner\'s answer to an exercise card (fill-blank, translation, multiple choice, arrange). Call it once after every such answer, before you comment on it. Do not call it for flashcards, pronunciation drills or ask_choice.',
    parameters: Type.Object({
      correct: Type.Boolean({ description: 'Whether the answer counts as right.' }),
      correctForm: Type.String({ description: 'The correct form, in the learner\'s preferred script or romanization.' }),
      correction: Type.String({ description: 'Short correction; empty when correct.' }),
    }),
    execute: async (toolCallId, params) => {
      const p = params as { correct: boolean; correctForm: string; correction: string }
      if (!answeredToolCallId) {
        const details = { recorded: false, reason: 'no_answered_card' }
        return { content: [{ type: 'text' as const, text: 'Refused: no_answered_card' }], details }
      }
      const card = recording?.card
      if (recording && card && card.toolCallId === answeredToolCallId && TUTOR_GRADED_TOOLS.has(card.toolName) && !scored) {
        scored = true
        try {
          await recording.memory(data =>
            recordExerciseResult(data, card.toolName, card.input, { ...card.details, is_correct: p.correct }),
          )
        } catch (err) {
          console.error('Recording the answer failed:', err)
        }
      }
      const shown = { recorded: true, cardToolCallId: answeredToolCallId }
      send({ type: 'tool_call', toolCallId: `${toolCallId}-verdict`, toolName: LEARN_VERDICT_TOOL, args: { ...p, ...shown } })
      return { content: [{ type: 'text' as const, text: 'Recorded.' }], details: shown }
    },
  }
}
