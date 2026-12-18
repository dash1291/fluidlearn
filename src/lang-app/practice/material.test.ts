import { SUMMARY_PREFIX } from '@fluid/ui/types'
import { describe, expect, it } from 'vitest'
import type { LanguageMemoryData } from '../memory/types'
import { finished, result, word } from './fixtures'
import { practiceMaterial } from './material'

const memory: LanguageMemoryData = {
  sessionCount: 0,
  lastSessionDate: null,
  totalExercises: 0,
  totalCorrect: 0,
  inferredLevel: 'beginner',
  words: { hodidde: { correctCount: 1, incorrectCount: 0, lastSeen: 1, meaning: 'went (past, I)' } },
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: null,
  vocabulary: { neeru: { word: 'neeru', translation: 'water', firstSeen: 1 } },
}

const summary = { role: 'user', content: [{ type: 'text', text: `${SUMMARY_PREFIX}SECRET-SUMMARY-TEXT` }] }
const user = { role: 'user', content: 'how do I say water?' }
const tutor = {
  role: 'assistant',
  content: [
    { type: 'text', text: 'Water is neeru.' },
    { type: 'toolCall', name: 'show_fill_blank', arguments: { sentence: 'Naanu ____', correct_answer: 'hodidde' } },
  ],
}

describe('practiceMaterial', () => {
  it('lists stored words as they are', () => {
    const text = practiceMaterial({ memory, messages: null, sessions: [] })

    expect(text).toContain('- neeru = water')
    expect(text).toContain('- hodidde = went (past, I)')
  })

  it('shows the messages after a leading summary, with text and tool calls, and not the summary', () => {
    const text = practiceMaterial({ memory: null, messages: [summary, user, tutor], sessions: [] })

    expect(text).toContain('## Learn conversation since the last saved compaction')
    expect(text).toContain('[User]: how do I say water?')
    expect(text).toContain('[Assistant]: Water is neeru.')
    expect(text).toContain('[Assistant used show_fill_blank]: {"sentence":"Naanu ____","correct_answer":"hodidde"}')
    expect(text).not.toContain('SECRET-SUMMARY-TEXT')
  })

  it('shows every message when the history has no summary', () => {
    const text = practiceMaterial({ memory: null, messages: [user, tutor], sessions: [] })

    expect(text).toContain('[User]: how do I say water?')
    expect(text).toContain('[Assistant]: Water is neeru.')
  })

  it.each([null, undefined, []])('says there is no Learn conversation for %j', (messages) => {
    const text = practiceMaterial({ memory: null, messages, sessions: [] })

    expect(text).toContain('## Learn conversation since the last saved compaction\n\nNo Learn conversation yet.')
  })

  it('shows a finished session as its date, item label, right or wrong, correction and the item a miss was tied to', () => {
    const a = word('a')
    const b = word('b')
    const session = finished(
      [
        { ...result(a.id, false, Date.UTC(2026, 11, 10), b.id), correction: 'use aa' },
        result(b.id, true, Date.UTC(2026, 11, 10)),
      ],
      [a, b],
    )

    const text = practiceMaterial({ memory: null, messages: null, sessions: [session] })

    expect(text).toContain('Session 2026-12-10:')
    expect(text).toContain('- a (a in English) | wrong | correction: use aa | miss tied to: b (b in English)')
    expect(text).toContain('- b (b in English) | right')
  })

  it('shows an abandoned session\'s recorded result, marked abandoned', () => {
    const a = word('a')
    const session = { ...finished([result(a.id, false, Date.UTC(2026, 11, 11))], [a]), finishedAt: null, score: null, abandonedAt: Date.UTC(2026, 11, 12) }

    const text = practiceMaterial({ memory: null, messages: null, sessions: [session] })

    expect(text).toContain('Session 2026-12-12 (abandoned by the learner before it finished):')
    expect(text).toContain('- a (a in English) | wrong')
  })

  it('lists compaction rows under "Taught in Learn, by date", oldest first, with a row without extract marked', () => {
    const text = practiceMaterial({
      memory: null,
      messages: null,
      sessions: [],
      compactions: [
        {
          createdAt: Date.UTC(2026, 10, 1),
          extract: { items: [{ kind: 'verb_form', text: 'hodidde', romanized: 'hOdidde', meaning: 'went (past, I)', note: 'corrected from hodenu' }] },
        },
        { createdAt: Date.UTC(2026, 11, 5), extract: null },
      ],
    })

    expect(text).toContain('## Taught in Learn, by date')
    expect(text).toContain('### 2026-11-01\n- hodidde (hOdidde) — went (past, I) [verb_form]; corrected from hodenu')
    expect(text).toContain('### 2026-12-05\n(not yet extracted)')
    expect(text.indexOf('2026-11-01')).toBeLessThan(text.indexOf('2026-12-05'))
  })

  describe('with an extraction marker', () => {
    const at = (m: object, timestamp: number) => ({ ...m, timestamp })
    const earlier = at(user, 1)
    const later = at({ role: 'user', content: 'and food?' }, 5)

    it('prints only messages after the marker, so extracted turns appear once', () => {
      const text = practiceMaterial({ memory: null, messages: [at(summary, 9), earlier, later], sessions: [], extractedThrough: 1 })

      expect(text).not.toContain('how do I say water?')
      expect(text).toContain('[User]: and food?')
      expect(text).not.toContain('SECRET-SUMMARY-TEXT')
    })

    it('says the conversation is already listed when every message is extracted', () => {
      const text = practiceMaterial({ memory: null, messages: [earlier, later], sessions: [], extractedThrough: 5 })

      expect(text).toContain('The recent Learn conversation is already listed in the items above.')
      expect(text).not.toContain('No Learn conversation yet.')
    })

    it('prints every message when there is no marker', () => {
      const text = practiceMaterial({ memory: null, messages: [earlier, later], sessions: [], extractedThrough: null })

      expect(text).toContain('how do I say water?')
      expect(text).toContain('and food?')
    })
  })
})
