import { describe, expect, it } from 'vitest'
import { SUMMARY_PREFIX } from '@fluid/ui/types'
import { learnSummaryFrom } from './learnSummary'

describe('learnSummaryFrom', () => {
  it('returns the summary text of a message built like the compaction code builds it', () => {
    const message = { role: 'user', content: [{ type: 'text', text: SUMMARY_PREFIX + 'Prefers romanization' }] }
    expect(learnSummaryFrom([message, { role: 'assistant', content: [] }])).toBe('Prefers romanization')
  })

  it('returns null for an ordinary user message', () => {
    expect(learnSummaryFrom([{ role: 'user', content: [{ type: 'text', text: 'hello' }] }])).toBeNull()
    expect(learnSummaryFrom([{ role: 'user', content: 'hello' }])).toBeNull()
  })

  it('returns null for no messages', () => {
    expect(learnSummaryFrom(null)).toBeNull()
    expect(learnSummaryFrom([])).toBeNull()
  })
})
