import { beforeEach, describe, expect, it, vi } from 'vitest'
import { detail, roadmap } from './fixtures'

const completeSimple = vi.fn()

vi.mock('@earendil-works/pi-ai', async importOriginal => ({
  ...(await importOriginal<typeof import('@earendil-works/pi-ai')>()),
  completeSimple: (...args: unknown[]) => completeSimple(...args),
  getEnvApiKey: () => 'test-key',
}))
vi.mock('@/lang-app/models', () => ({ DESIGNER_MODEL: { id: 'test-designer' } }))

import { designRoadmap, expandUnit } from './designer'
import { roadmapPrompt, unitPrompt } from './designerSpec'
import type { LearnerProfile } from './designerSpec'

const profile: LearnerProfile = {
  language: 'french',
  languageName: 'French',
  goal: 'Get by on a trip.',
  isDefault: false,
  level: 'Complete beginner with no prior study.',
  brief: { register: 'polite', exclusions: ['slang'], notes: 'Travelling in May.' },
  learnerContext: 'Likes short drills.',
}

const toolCall = (name: string, args: unknown) => ({
  stopReason: 'toolUse',
  usage: { input: 1, output: 1 },
  content: [{ type: 'toolCall', name, arguments: args }],
})

describe('designer prompts', () => {
  beforeEach(() => completeSimple.mockReset())

  it('sends the roadmap prompt the spec builder produces', async () => {
    completeSimple.mockResolvedValue(toolCall('submit_plan', { milestones: roadmap.milestones }))

    await designRoadmap(profile)

    const [, context] = completeSimple.mock.calls[0]
    const expected = roadmapPrompt(profile)
    expect(context.systemPrompt).toBe(expected.system)
    expect(context.messages[0].content).toBe(expected.user)
    expect(context.tools[0].name).toBe('submit_plan')
  })

  it('sends the unit prompt the spec builder produces', async () => {
    completeSimple.mockResolvedValue(toolCall('submit_unit', detail))
    const plan = {
      pronunciationRules: ['r is guttural, as in rue'],
      milestones: roadmap.milestones.map(m => ({
        ...m,
        status: 'pending' as const,
        units: m.units.map(u => ({ ...u, buildsOn: u.id === 'm1u2' ? ['m1u1'] : undefined, status: 'pending' as const })),
      })),
    }

    await expandUnit(profile, plan, 'm1u2')

    const [, context] = completeSimple.mock.calls[0]
    const expected = unitPrompt(profile, plan, 'm1u2')
    expect(context.systemPrompt).toBe(expected.system)
    expect(context.messages[0].content).toBe(expected.user)
    expect(context.messages[0].content).toContain('Builds on: m1u1')
    expect(context.tools[0].name).toBe('submit_unit')
  })
})
