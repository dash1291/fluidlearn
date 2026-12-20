import { describe, expect, it } from 'vitest'
import { createLanguageTools } from './piDefinitions'

describe('show_fill_blank schema', () => {
  it('has no hint field', () => {
    const tool = createLanguageTools(async () => ({} as never)).find((t) => t.name === 'show_fill_blank')
    expect(tool).toBeDefined()
    expect(Object.keys((tool!.parameters as { properties: object }).properties)).not.toContain('hint')
  })
})

describe('show_multiple_choice validation', () => {
  const run = (args: object) => {
    const tool = createLanguageTools(() => {}).find((t) => t.name === 'show_multiple_choice')!
    return tool.execute('call1', args as never)
  }

  it('accepts options stored as a JSON string', async () => {
    await expect(
      run({ options: '["ashte", "kooda", "matthu", "jotege"]', question: 'Which word means "how much"?', correct_index: 1 }),
    ).resolves.toBeDefined()
  })

  it('rejects unreadable options with a validation error', async () => {
    await expect(run({ options: 'ashte, kooda', question: 'q', correct_index: 0 })).rejects.toThrow('options must be an array')
  })
})
