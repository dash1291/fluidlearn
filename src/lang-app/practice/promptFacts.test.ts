import { describe, expect, it } from 'vitest'
import type { CompactionRecord } from './compactions'
import { getPracticePrompt } from './prompt'
import { factsSection, promptFactsFor } from './promptFacts'
import type { PracticeSession } from './types'

const DAY = 86_400_000
const NOW = 100 * DAY

const compactions: CompactionRecord[] = [
  { createdAt: 1, extract: { items: ['a', 'b', 'c', 'd', 'e'].map((text) => ({ kind: 'word' as const, text, meaning: 'm' })) } },
]

const past: PracticeSession = {
  id: 'past',
  items: [{ id: 'item-1', kind: 'word', word: 'a', translation: 'x', sourceKey: 'a' }],
  results: [{ itemId: 'item-1', correct: false, answer: 'a', correctForm: 'a', correction: '', causeItemId: null, missNote: 'mixed up the ending', at: NOW - 1 }],
  messages: [],
  startedAt: NOW - 2,
  finishedAt: NOW - 1,
  abandonedAt: null,
  score: 0,
}

const current: PracticeSession = {
  ...past,
  id: 'current',
  items: [
    { id: 'item-1', kind: 'word', word: 'a', translation: 'x', sourceKey: 'a' },
    { id: 'item-2', kind: 'word', word: 'b', translation: 'y', sourceKey: 'b' },
  ],
  results: [],
  finishedAt: null,
  score: null,
}

describe('practice prompt facts', () => {
  it('carries the verdict, the miss note and the no-numbers rule', () => {
    const facts = promptFactsFor({ compactions, sessions: [past, current], session: current, now: NOW })
    expect(facts.verdict).toBe('learn')
    const prompt = getPracticePrompt({ language: 'kannada', languageName: 'Kannada', declaredItems: current.items, facts })
    expect(prompt).toContain('Verdict from earlier sessions: learn.')
    expect(prompt).toContain('last miss: mixed up the ending')
    expect(prompt).toContain('Never state a count or number of items.')
  })

  it('marks an item practised before only when an earlier session covered it', () => {
    const facts = promptFactsFor({ compactions, sessions: [past, current], session: current, now: NOW })
    expect(facts.items.map((i) => i.practisedBefore)).toEqual([true, false])
  })

  it('gives the same block on every message of one session', () => {
    const first = promptFactsFor({ compactions, sessions: [past, current], session: current, now: NOW })
    const answered = { ...current, results: [{ ...past.results[0], itemId: 'item-2', correct: false, missNote: 'new miss', at: NOW + 1000 }] }
    const later = promptFactsFor({ compactions, sessions: [past, answered], session: answered, now: NOW + 60_000 })
    expect(factsSection(later)).toBe(factsSection(first))
  })
})
