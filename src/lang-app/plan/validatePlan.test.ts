import { describe, expect, it } from 'vitest'
import { validateRoadmap, validateUnit } from './validatePlan'
import type { DesignedPlan } from '@/lang-app/memory/types'

const profile = { goal: 'Get by on a trip.', isDefault: false, level: 'Complete beginner.', brief: {} }

const unit = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Unit ${id}`,
  objectives: ['say hello'],
  masteryCriteria: ['says hello'],
  ...extra,
})

const rawRoadmap = (): any => ({
  pronunciationRules: ['r is guttural, as in rue'],
  cultureNotes: ['Greet with bonjour.'],
  milestones: [
    { id: 'm1', title: 'Basics', description: 'Greet people.', units: [unit('m1u1'), unit('m1u2', { buildsOn: ['m1u1'] })] },
    { id: 'm2', title: 'Getting around', description: 'Ask the way.', units: [unit('m2u1', { buildsOn: ['m1u2'] })] },
  ],
})

const phrase = (n = 'a') => ({ native: n, romanized: n, english: n })

const rawUnit = (): any => ({
  goalPhrases: [phrase(), phrase('b'), phrase('c')],
  grammar: [{ pattern: 'x + y', meaning: 'does z', examples: [phrase(), phrase('b'), phrase('c')] }],
  vocabulary: [phrase('d')],
  productionTasks: ['Say hello', 'Say bye', 'Say thanks'],
  dialogue: [{ speaker: 'A', native: 'a', romanized: 'a', english: 'a' }],
  exerciseProgression: ['lesson card', 'fill in the blank', 'translation'],
  pitfalls: [],
  uncertainties: [],
})

const roadmapOf = (raw = rawRoadmap()): DesignedPlan => {
  const r = validateRoadmap(raw, profile, 'test')
  if (!r.ok) throw new Error(r.errors.join('; '))
  return r.value
}

describe('validateRoadmap', () => {
  it('accepts a roadmap and returns the stored shape with goal and level from the profile', () => {
    const result = validateRoadmap(rawRoadmap(), profile, 'claude-code')

    expect(result).toEqual({
      ok: true,
      value: {
        goal: 'Get by on a trip.',
        isDefault: false,
        level: 'Complete beginner.',
        brief: {},
        pronunciationRules: ['r is guttural, as in rue'],
        cultureNotes: ['Greet with bonjour.'],
        milestones: [
          { id: 'm1', title: 'Basics', description: 'Greet people.', units: [unit('m1u1'), unit('m1u2', { buildsOn: ['m1u1'] })] },
          { id: 'm2', title: 'Getting around', description: 'Ask the way.', units: [unit('m2u1', { buildsOn: ['m1u2'] })] },
        ],
        designedBy: 'claude-code',
      },
    })
  })

  it('refuses a roadmap with one milestone, which the schema allows no fewer than two', () => {
    const raw = rawRoadmap()
    raw.milestones.pop()
    const result = validateRoadmap(raw, profile, 'x')
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors.join('\n')).toContain('milestones: must not have fewer than 2 items')
  })

  it('refuses six pronunciation rules instead of cutting them to five', () => {
    const raw = rawRoadmap()
    raw.pronunciationRules = ['1', '2', '3', '4', '5', '6']
    const result = validateRoadmap(raw, profile, 'x')
    expect(!result.ok && result.errors.join('\n')).toContain('pronunciationRules')
  })

  it('refuses a unit with no objectives', () => {
    const raw = rawRoadmap()
    raw.milestones[0].units[0].objectives = []
    const result = validateRoadmap(raw, profile, 'x')
    expect(!result.ok && result.errors.join('\n')).toContain('objectives')
  })

  it('refuses a repeated milestone id', () => {
    const raw = rawRoadmap()
    raw.milestones[1].id = 'm1'
    expect(validateRoadmap(raw, profile, 'x')).toEqual({ ok: false, errors: ['milestone id m1 is used more than once'] })
  })

  it('refuses a repeated unit id, also across milestones', () => {
    const raw = rawRoadmap()
    raw.milestones[1].units[0].id = 'm1u1'
    raw.milestones[1].units[0].buildsOn = undefined
    expect(validateRoadmap(raw, profile, 'x')).toEqual({ ok: false, errors: ['unit id m1u1 is used more than once'] })
  })

  it('refuses a buildsOn that names no unit', () => {
    const raw = rawRoadmap()
    raw.milestones[0].units[1].buildsOn = ['m9u9']
    expect(validateRoadmap(raw, profile, 'x')).toEqual({
      ok: false,
      errors: ['unit m1u2 builds on m9u9, which is not a unit in the roadmap'],
    })
  })

  it('refuses a unit that carries detail', () => {
    const raw = rawRoadmap()
    raw.milestones[0].units[0].detail = rawUnit()
    expect(validateRoadmap(raw, profile, 'x')).toEqual({
      ok: false,
      errors: ['unit m1u1 carries detail; the roadmap holds no unit detail'],
    })
  })
})

describe('validateUnit', () => {
  it('accepts a unit of the roadmap', () => {
    const result = validateUnit(rawUnit(), roadmapOf(), 'm1u1')
    expect(result.ok).toBe(true)
    expect(result.ok && result.value.goalPhrases).toHaveLength(3)
  })

  it('refuses a unit id that is not in the roadmap', () => {
    expect(validateUnit(rawUnit(), roadmapOf(), 'm7u7')).toEqual({ ok: false, errors: ['unit m7u7 is not in the roadmap'] })
  })

  it('refuses two goal phrases where the schema wants at least three', () => {
    const raw = rawUnit()
    raw.goalPhrases.pop()
    const result = validateUnit(raw, roadmapOf(), 'm1u1')
    expect(!result.ok && result.errors.join('\n')).toContain('goalPhrases: must not have fewer than 3 items')
  })

  it('refuses a goal phrase with an empty romanisation', () => {
    const raw = rawUnit()
    raw.goalPhrases[1].romanized = ' '
    expect(validateUnit(raw, roadmapOf(), 'm1u1')).toEqual({ ok: false, errors: ['goalPhrases[1].romanized is empty'] })
  })

  it('refuses a vocabulary entry with empty english', () => {
    const raw = rawUnit()
    raw.vocabulary[0].english = ''
    expect(validateUnit(raw, roadmapOf(), 'm1u1')).toEqual({ ok: false, errors: ['vocabulary[0].english is empty'] })
  })

  it('refuses a grammar example with empty native script', () => {
    const raw = rawUnit()
    raw.grammar[0].examples[2].native = ''
    expect(validateUnit(raw, roadmapOf(), 'm1u1')).toEqual({ ok: false, errors: ['grammar[0].examples[2].native is empty'] })
  })

  it('refuses a dialogue line with an empty speaker, native, romanisation or english', () => {
    for (const field of ['speaker', 'native', 'romanized', 'english']) {
      const raw = rawUnit()
      raw.dialogue[0][field] = '  '
      expect(validateUnit(raw, roadmapOf(), 'm1u1')).toEqual({ ok: false, errors: [`dialogue[0].${field} is empty`] })
    }
  })
})
