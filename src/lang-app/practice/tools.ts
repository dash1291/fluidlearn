import { Type } from '@earendil-works/pi-ai'
import type { AgentTool } from '@earendil-works/pi-agent-core'
import { createLanguageTools } from '../tools/piDefinitions'
import { recordResult } from './session'
import type { PracticeStore } from './store'
import { buildPracticeSummary, itemLabel, PRACTICE_SUMMARY_TOOL } from './summary'
import { PRACTICE_RECORD_TOOL } from './verdict'

const ABANDONED_TEXT = 'session_abandoned: the learner started over, so this session is closed. Do not call practice tools; the learner is moving to a new session.'

const PLAN_TOOLS = new Set(['set_learning_plan', 'update_learning_plan'])

export interface PracticeToolDeps {
  language: string
  sessionId: string
  store: () => Promise<PracticeStore>
  getUserId: () => Promise<string | null>
  now: () => number
  answeredToolCallId?: string
}

function text(message: string, details: unknown, terminate?: boolean) {
  return { content: [{ type: 'text' as const, text: message }], details, ...(terminate ? { terminate } : {}) }
}

export function createPracticeTools(send: (event: object) => void, deps: PracticeToolDeps): AgentTool<any>[] {
  const exerciseTools = createLanguageTools(send, { language: deps.language }).filter((t) => !PLAN_TOOLS.has(t.name))

  let queue: Promise<unknown> = Promise.resolve()
  const serialized = <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    (...args: A): Promise<R> => {
      const run = queue.then(() => fn(...args))
      queue = run.catch(() => undefined)
      return run
    }

  const record: AgentTool<any> = {
    name: PRACTICE_RECORD_TOOL,
    label: 'Record result',
    description:
      'Record the result for one practice item. Call exactly once per item, after judging the learner\'s answer, in the same response as the next exercise card: this call first, then the card for an item that has no result yet. On the last item call it alone, after the closing text. The reply says whether it was recorded and which items still have no result.',
    parameters: Type.Object({
      itemId: Type.String({ description: 'Id of the tested item, as listed in the system prompt.' }),
      correct: Type.Boolean(),
      answer: Type.String({ description: 'What the learner answered.' }),
      correctForm: Type.String({ description: 'The correct form.' }),
      correction: Type.String({ description: 'Short correction shown on the score card; empty when correct.' }),
      causeItemId: Type.Union([Type.String(), Type.Null()], {
        description:
          'On a miss: the id of the item the mistake came from (the tested item or another listed item), or null (or an empty string) when there is no cause on the list, such as spelling or word order. null when correct.',
      }),
      missNote: Type.String({ description: 'On a miss: one line in plain words on what went wrong. Empty when correct.' }),
    }),
    execute: serialized(async (toolCallId, params) => {
      const p = params as {
        itemId: string
        correct: boolean
        answer: string
        correctForm: string
        correction: string
        causeItemId: string | null
        missNote: string
      }
      const refuse = (reason: string) => text(`Refused: ${reason === 'session_abandoned' ? ABANDONED_TEXT : reason}`, { recorded: false, reason })

      const userId = await deps.getUserId()
      if (!userId) return refuse('not_signed_in')
      const store = await deps.store()
      const session = await store.getById(userId, deps.sessionId)
      if (!session) return refuse('session_not_found')
      if (session.abandonedAt !== null) return refuse('session_abandoned')
      if (session.items.length === 0) {
        return text('Refused: this session has no items.', { recorded: false, reason: 'not_started' })
      }
      const causeItemId = p.causeItemId || null
      if (!p.correct && causeItemId !== null && !session.items.some((i) => i.id === causeItemId)) {
        return refuse('unknown_cause_item')
      }

      const outcome = recordResult(session, {
        itemId: p.itemId,
        correct: p.correct,
        answer: p.answer,
        correctForm: p.correctForm,
        correction: p.correct ? '' : p.correction,
        causeItemId: p.correct ? null : causeItemId,
        missNote: p.correct ? '' : p.missNote,
        ...(deps.answeredToolCallId ? { cardToolCallId: deps.answeredToolCallId } : {}),
        at: deps.now(),
      })
      if (!outcome.ok) {
        if (outcome.reason !== 'unknown_item') return refuse(outcome.reason)
        const valid = session.items.map((i) => `${i.id}: ${itemLabel(i)}`).join('\n')
        const left = session.items.filter((i) => !session.results.some((r) => r.itemId === i.id)).map((i) => i.id)
        return text(`Refused: unknown_item. Valid ids:\n${valid}\nStill without a result: ${left.join(', ') || 'none'}`, {
          recorded: false,
          reason: 'unknown_item',
        })
      }

      await store.save(userId, outcome.session)
      const remaining = outcome.remaining.map((i) => i.id)
      const size = outcome.session.items.length
      const answered = size - remaining.length
      const causeItem =
        !p.correct && causeItemId !== null && causeItemId !== p.itemId
          ? outcome.session.items.find((i) => i.id === causeItemId)
          : undefined
      const shown = {
        recorded: true,
        answered,
        size,
        ...(deps.answeredToolCallId ? { cardToolCallId: deps.answeredToolCallId } : {}),
        ...(causeItem ? { causeLabel: itemLabel(causeItem) } : {}) }
      send({ type: 'tool_call', toolCallId: `${toolCallId}-verdict`, toolName: PRACTICE_RECORD_TOOL, args: { ...p, ...shown } })

      if (outcome.session.finishedAt === null) {
        return text(`Recorded. Items still without a result: ${remaining.join(', ')}`, { ...shown, remaining })
      }

      const past = await store.listForLanguage(userId, deps.language)
      send({
        type: 'tool_call',
        toolCallId: `${toolCallId}-summary`,
        toolName: PRACTICE_SUMMARY_TOOL,
        args: buildPracticeSummary(outcome.session, past),
      })
      return text(
        `Recorded. The session is finished: ${outcome.session.score} of ${outcome.session.items.length} right. The score card is shown.`,
        { ...shown, remaining, finished: true, score: outcome.session.score },
        true,
      )
    }),
  }

  return [...exerciseTools, record]
}
