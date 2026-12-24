import { describe, expect, it } from 'vitest'
import { GOAL_OPTIONS, LEVEL_OPTIONS } from '@/lang-app/plan/options'
import { getSystemPrompt } from './system-prompt'
import { renderKannadaVerbTable } from './reference/kannada-verbs'
import { KANNADA_WRITTEN_RULES, KANNADA_WRITTEN_RULES_AND_EXAMPLES } from './reference/kannada-rules'
import { TAMIL_WRITTEN_RULES_AND_EXAMPLES } from './reference/tamil-rules'
import { verbReferenceFor } from './reference/verb-reference'

describe('getSystemPrompt reference table', () => {
  it('is unchanged when no table is passed', () => {
    const withMemory = getSystemPrompt('kannada', 'Kannada', 'ctx')
    expect(getSystemPrompt('kannada', 'Kannada', 'ctx', undefined)).toBe(withMemory)
    expect(withMemory).not.toContain('Verb Form Reference')
    expect(withMemory.endsWith('- Use natural, everyday vocabulary.')).toBe(true)
  })

  it('appends the table as a headed section when passed', () => {
    const table = renderKannadaVerbTable(['ಮಾಡು'])
    const prompt = getSystemPrompt('kannada', 'Kannada', null, table)
    expect(prompt).toContain('## Verb Form Reference')
    expect(prompt.endsWith(table)).toBe(true)
    expect(prompt.startsWith(getSystemPrompt('kannada', 'Kannada', null))).toBe(true)
  })

  it('renders only the lemmas asked for', () => {
    const table = renderKannadaVerbTable(['ಮಾಡು'])
    expect(table).toContain('ಮಾಡು (do, make)')
    expect(table).not.toContain('ಬರು')
  })

  it('gives other languages no table, so their prompt is unchanged', () => {
    expect(verbReferenceFor('hindi')).toBeUndefined()
    expect(getSystemPrompt('hindi', 'Hindi', null, verbReferenceFor('hindi'))).toBe(getSystemPrompt('hindi', 'Hindi', null))
  })

  it('gives Kannada the rules and example verbs, not the per-verb table', () => {
    const reference = verbReferenceFor('kannada') ?? ''
    expect(reference).toBe(KANNADA_WRITTEN_RULES_AND_EXAMPLES)
    expect(reference).toContain(KANNADA_WRITTEN_RULES)
    expect(reference).toContain('ಎನ್ನು -> ಎಂದ')
    expect(reference).not.toContain('ಮಾತನಾಡು (')
    const prompt = getSystemPrompt('kannada', 'Kannada', null, reference)
    expect(prompt).toContain('Written Kannada verb forms')
    expect(prompt).not.toContain('ಮಾತನಾಡು (')
  })
})

describe('getSystemPrompt Tamil reference', () => {
  it('gives Tamil the rules and example verbs and leaves the base prompt as it was', () => {
    const reference = verbReferenceFor('tamil') ?? ''
    expect(reference).toBe(TAMIL_WRITTEN_RULES_AND_EXAMPLES)
    const prompt = getSystemPrompt('tamil', 'Tamil', null, reference)
    expect(prompt.startsWith(getSystemPrompt('tamil', 'Tamil', null))).toBe(true)
    expect(prompt.endsWith(reference)).toBe(true)
    expect(prompt).toContain('Written Tamil verb forms')
  })
})

describe('getSystemPrompt grading', () => {
  it('has the tutor judge every answer and record it with the verdict tool', () => {
    const prompt = getSystemPrompt('kannada', 'Kannada', null)
    expect(prompt).not.toContain('Checked in code')
    expect(prompt).toContain('record_answer_result')
  })
})

describe('getSystemPrompt taught forms', () => {
  it('limits extra material to taught forms and drops the spoken-endings rule', () => {
    const prompt = getSystemPrompt('kannada', 'Kannada', null)
    expect(prompt).not.toContain('spoken endings included')
    expect(prompt).toContain('uses forms already taught in this conversation or the current unit')
    expect(prompt).toContain('Do not introduce an alternative-register form')
  })
})

describe('getSystemPrompt plan options', () => {
  it('offers every goal and level label with its id', () => {
    const prompt = getSystemPrompt('kannada', 'Kannada', null)
    for (const o of GOAL_OPTIONS) expect(prompt).toContain(`"${o.label}" is goalOptionId \`${o.id}\``)
    for (const o of LEVEL_OPTIONS) expect(prompt).toContain(`"${o.label}" is levelOptionId \`${o.id}\``)
  })
})
