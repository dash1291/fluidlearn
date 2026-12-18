import { Type } from '@earendil-works/pi-ai'
import type { AgentTool } from '@earendil-works/pi-agent-core'

export const LEARN_VERDICT_TOOL = 'record_answer_result'

export function createLearnVerdictTool(send: (event: object) => void, answeredToolCallId?: string): AgentTool<any> {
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
      const shown = { recorded: true, cardToolCallId: answeredToolCallId }
      send({ type: 'tool_call', toolCallId: `${toolCallId}-verdict`, toolName: LEARN_VERDICT_TOOL, args: { ...p, ...shown } })
      return { content: [{ type: 'text' as const, text: 'Recorded.' }], details: shown }
    },
  }
}
