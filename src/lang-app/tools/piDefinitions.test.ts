import { describe, expect, it } from 'vitest'
import { createLanguageTools } from './piDefinitions'

describe('show_fill_blank schema', () => {
  it('has no hint field', () => {
    const tool = createLanguageTools(async () => ({} as never)).find((t) => t.name === 'show_fill_blank')
    expect(tool).toBeDefined()
    expect(Object.keys((tool!.parameters as { properties: object }).properties)).not.toContain('hint')
  })
})
