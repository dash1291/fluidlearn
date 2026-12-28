import { describe, expect, it, vi } from 'vitest'
import { createLearnVerdictTool, LEARN_VERDICT_TOOL } from './learnVerdict'
import { emptyMemoryData } from '@/lang-app/memory/progress'
import type { LanguageMemoryData } from '@/lang-app/memory/types'

const args = { correct: false, correctForm: 'saw', correction: 'past tense' }

describe('Learn verdict tool', () => {
  it('returns the answered card id in details and sends a live item', async () => {
    const send = vi.fn()
    const tool = createLearnVerdictTool(send, 'card1')
    const res = await tool.execute('t1', args as never)
    expect(res.details).toEqual({ recorded: true, cardToolCallId: 'card1' })
    expect(send).toHaveBeenCalledWith({
      type: 'tool_call',
      toolCallId: 't1-verdict',
      toolName: LEARN_VERDICT_TOOL,
      args: { ...args, recorded: true, cardToolCallId: 'card1' },
    })
  })

  it('records nothing and sends nothing without an answered card', async () => {
    const send = vi.fn()
    const res = await createLearnVerdictTool(send, undefined).execute('t1', args as never)
    expect(res.details).toEqual({ recorded: false, reason: 'no_answered_card' })
    expect(send).not.toHaveBeenCalled()
  })

  describe('recording', () => {
    const card = (toolName = 'show_fill_blank') => ({
      toolCallId: 'card1',
      toolName,
      input: { correct_answer: 'mane', answer_meaning: 'house' },
      details: { answer: 'mane', toolCallId: 'card1' },
    })
    const writer = () => {
      let data = emptyMemoryData()
      const memory = vi.fn(async (change: (d: LanguageMemoryData) => LanguageMemoryData | null) => {
        data = change(data) ?? data
      })
      return { memory, data: () => data }
    }

    it('writes the word result and totals for a tutor-graded card, once', async () => {
      const w = writer()
      const tool = createLearnVerdictTool(vi.fn(), 'card1', { card: card(), memory: w.memory })
      await tool.execute('t1', { ...args, correct: true } as never)
      await tool.execute('t2', { ...args, correct: false } as never)
      expect(w.data().words.mane).toMatchObject({ correctCount: 1, incorrectCount: 0, meaning: 'house' })
      expect(w.data().totalExercises).toBe(1)
      expect(w.data().totalCorrect).toBe(1)
    })

    it('counts an incorrect verdict as wrong', async () => {
      const w = writer()
      await createLearnVerdictTool(vi.fn(), 'card1', { card: card(), memory: w.memory }).execute('t1', args as never)
      expect(w.data().words.mane.incorrectCount).toBe(1)
    })

    it('writes nothing for a self-graded card or when the answered card is unknown', async () => {
      const w = writer()
      await createLearnVerdictTool(vi.fn(), 'card1', { card: card('show_flashcard'), memory: w.memory }).execute('t1', args as never)
      await createLearnVerdictTool(vi.fn(), 'card1', { card: null, memory: w.memory }).execute('t1', args as never)
      expect(w.memory).not.toHaveBeenCalled()
    })

    it('still records the verdict when the write fails', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const res = await createLearnVerdictTool(vi.fn(), 'card1', { card: card(), memory: vi.fn().mockRejectedValue(new Error('x')) }).execute('t1', args as never)
      expect(res.details).toEqual({ recorded: true, cardToolCallId: 'card1' })
    })
  })
})
