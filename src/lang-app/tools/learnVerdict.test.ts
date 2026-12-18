import { describe, expect, it, vi } from 'vitest'
import { createLearnVerdictTool, LEARN_VERDICT_TOOL } from './learnVerdict'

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
})
