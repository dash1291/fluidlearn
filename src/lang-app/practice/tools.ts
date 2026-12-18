import { Type } from '@earendil-works/pi-ai'
import type { AgentTool } from '@earendil-works/pi-agent-core'
import { createLanguageTools } from '../tools/piDefinitions'
import { recordResult } from './session'
import type { PracticeStore } from './store'
import { buildPracticeSummary, itemLabel, PRACTICE_SUMMARY_TOOL } from './summary'
import type { PracticeItem } from './types'
import { PRACTICE_RECORD_TOOL } from './verdict'

export const PRACTICE_START_TOOL = 'start_practice'
export const MIN_DECLARED_ITEMS = 5
export const MAX_DECLARED_ITEMS = 10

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

function text(message: string, details: unknown) {
  return { content: [{ type: 'text' as const, text: message }], details }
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

  const start: AgentTool<any> = {
    name: PRACTICE_START_TOOL,
    label: 'Start practice',
    description:
      'Declare the items this session tests, 5 to 10, aiming for 10. Call once, before the first question. Each item is a word (kind word, with word and meaning) or a pattern (kind pattern, with pattern and meaning). The reply gives the id of each item; use those ids in record_practice_result.',
    parameters: Type.Object({
      items: Type.Array(
        Type.Object({
          kind: Type.Union([Type.Literal('word'), Type.Literal('pattern')]),
          word: Type.Optional(Type.String({ description: 'The word, for kind word.' })),
          pattern: Type.Optional(Type.String({ description: 'The pattern, for kind pattern.' })),
          meaning: Type.String({ description: 'What it means in English.' }),
          pronunciation: Type.Optional(Type.String({ description: 'Kind word only.' })),
          examples: Type.Optional(
            Type.Array(Type.Object({ native: Type.String(), romanized: Type.String(), english: Type.String() })),
          ),
          trap: Type.Optional(Type.String({ description: 'Kind pattern only: the common mistake.' })),
        }),
      ),
    }),
    execute: serialized(async (_toolCallId, params) => {
      const p = params as {
        items: {
          kind: 'word' | 'pattern'
          word?: string
          pattern?: string
          meaning: string
          pronunciation?: string
          examples?: { native: string; romanized: string; english: string }[]
          trap?: string
        }[]
      }
      const refuse = (reason: string, message = reason) => text(`Refused: ${message}`, { started: false, reason })

      const userId = await deps.getUserId()
      if (!userId) return refuse('not_signed_in')
      const store = await deps.store()
      const session = await store.getById(userId, deps.sessionId)
      if (!session) return refuse('session_not_found')
      if (session.finishedAt !== null) return refuse('session_finished')
      if (session.abandonedAt !== null) return refuse('session_abandoned', ABANDONED_TEXT)
      if (session.items.length > 0) {
        const listed = session.items.map((i) => `${i.id}: ${itemLabel(i)}`).join('\n')
        return text(`Refused: already_started: this session already has its items. Do not call start_practice again. Use these ids:\n${listed}`, {
          started: false,
          reason: 'already_started',
          items: session.items.map((i) => ({ id: i.id, label: itemLabel(i) })),
        })
      }
      if (p.items.length < MIN_DECLARED_ITEMS || p.items.length > MAX_DECLARED_ITEMS) {
        return refuse(
          'item_count',
          `item_count: declare ${MIN_DECLARED_ITEMS} to ${MAX_DECLARED_ITEMS} items, not ${p.items.length}`,
        )
      }

      const items: PracticeItem[] = []
      for (const [index, raw] of p.items.entries()) {
        const id = `item-${index + 1}`
        if (raw.kind === 'word') {
          if (!raw.word) return refuse('invalid_item', `invalid_item: item ${index + 1} is a word with no word`)
          items.push({
            id,
            kind: 'word',
            word: raw.word,
            translation: raw.meaning,
            ...(raw.pronunciation ? { pronunciation: raw.pronunciation } : {}),
          })
        } else {
          if (!raw.pattern) return refuse('invalid_item', `invalid_item: item ${index + 1} is a pattern with no pattern`)
          items.push({
            id,
            kind: 'pattern',
            pattern: raw.pattern,
            meaning: raw.meaning,
            examples: raw.examples ?? [],
            ...(raw.trap ? { trap: raw.trap } : {}),
          })
        }
      }

      await store.setItems(userId, deps.sessionId, items)
      const declared = items.map((i) => ({ id: i.id, label: itemLabel(i) }))
      return text(
        `Declared ${items.length} items. Use these ids in record_practice_result:\n${declared.map((d) => `${d.id}: ${d.label}`).join('\n')}`,
        { started: true, size: items.length, items: declared },
      )
    }),
  }

  const record: AgentTool<any> = {
    name: PRACTICE_RECORD_TOOL,
    label: 'Record result',
    description:
      'Record the result for one practice item. Call exactly once per item, after judging the learner\'s answer. The reply says whether it was recorded, which items still have no result, and the score when the session is finished.',
    parameters: Type.Object({
      itemId: Type.String({ description: 'Id of the tested item, as returned by start_practice.' }),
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
        return text('Refused: call start_practice first to declare the items.', { recorded: false, reason: 'not_started' })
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
        `Recorded. The session is finished: ${outcome.session.score} of ${outcome.session.items.length} right. The score card is shown; close briefly.`,
        { ...shown, remaining, finished: true, score: outcome.session.score },
      )
    }),
  }

  return [...exerciseTools, start, record]
}
