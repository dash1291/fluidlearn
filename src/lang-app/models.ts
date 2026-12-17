import { getModel } from '@earendil-works/pi-ai'
import type { Model } from '@earendil-works/pi-ai'

type AnthropicModel = Model<'anthropic-messages'>

// `reasoning: false` keeps pi-ai from sending any `thinking` parameter. These
// models think adaptively when it is omitted, and Fable rejects an explicit
// `thinking: { type: 'disabled' }`.
function claude5(id: string, name: string, cost: AnthropicModel['cost']): AnthropicModel {
  return {
    id,
    name,
    api: 'anthropic-messages',
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com',
    reasoning: false,
    input: ['text', 'image'],
    cost,
    contextWindow: 1_000_000,
    maxTokens: 128_000,
  }
}

export const TUTOR_MODEL: Model<'openai-completions'> = {
  id: 'google/gemini-3.8-flash',
  name: 'Google: Gemini 3.8 Flash',
  api: 'openai-completions',
  provider: 'openrouter',
  baseUrl: 'https://openrouter.ai/api/v1',
  reasoning: false,
  input: ['text', 'image'],
  cost: {
    input: 0.825,
    output: 4.125,
    cacheRead: 0.0825,
    cacheWrite: 0.0416666666666667,
  },
  contextWindow: 1048576,
  maxTokens: 65536,
}

export const DESIGNER_MODEL: AnthropicModel = claude5('claude-fable-5-1', 'Claude Fable 5.1', {
  input: 10,
  output: 50,
  cacheRead: 1,
  cacheWrite: 12.5,
})

export const UTILITY_MODEL = getModel('anthropic', 'claude-haiku-4-5')
