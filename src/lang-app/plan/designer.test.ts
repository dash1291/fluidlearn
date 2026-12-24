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

const ROADMAP_SYSTEM = `You are a curriculum designer for French, writing for an AI tutor that teaches English speakers through short interactive exercises. You are an expert in French as it is actually spoken and in second-language acquisition.

Design a complete, personalised roadmap for one learner: milestones, each broken into units, with objectives and mastery criteria for every unit. The tutor follows it unit by unit and advances only when the mastery criteria are met.

Principles:
- Phrases set the direction; rules are what the learner learns. Every unit exists to make the learner able to say specific things in a situation that matters to them, and to understand the rules those phrases run on well enough to make new sentences.
- Order units by the learner's priority situations when given, otherwise by usefulness for the goal. Earlier units teach the rules later units depend on; record those dependencies in buildsOn.
- Size the roadmap to the time available when stated. A unit is one to three sessions of about fifteen minutes.
- Pronunciation is five rules or fewer, stated once at plan level and taught briefly inside the first unit. Do not make a unit about the sound system.
- Objectives and mastery criteria are observable behaviours, stated briefly. Phrases, rules, and exercises are designed later, unit by unit, so do not include them here.
- Milestones group units into outcomes the learner would notice in real life.

When the design is complete, call submit_plan exactly once with the full roadmap.`

const ROADMAP_USER = `Language: French
Goal: Get by on a trip.
Self-assessed level: Complete beginner with no prior study.
Time available: not stated; pace by mastery with no fixed end and size the roadmap to the goal
Register needed: polite
Priority situations, in the learner's order: not stated; infer them from the goal
Explicitly not needed: slang
Notes from the tutor's conversation with the learner:
Travelling in May.
Learner history and preferences:
Likes short drills.`

const UNIT_USER = `Language: French
Goal: Get by on a trip.
Self-assessed level: Complete beginner with no prior study.
Time available: not stated; pace by mastery with no fixed end and size the roadmap to the goal
Register needed: polite
Priority situations, in the learner's order: not stated; infer them from the goal
Explicitly not needed: slang
Notes from the tutor's conversation with the learner:
Travelling in May.
Learner history and preferences:
Likes short drills.

Full roadmap, for context on what comes before and after:
[m1] Basics
  [m1u1] Greetings
  [m1u2] Ordering

Plan-level pronunciation rules (already fixed; assume the learner has met them):
- r is guttural, as in rue

Design unit [m1u2] "Ordering" in milestone [m1] "Basics".
Objectives:
- order
Mastery criteria:
- orders
Builds on: m1u1

Call submit_unit once with the finished unit.`

describe('designer prompts', () => {
  beforeEach(() => completeSimple.mockReset())

  it('sends the roadmap prompt text to the model', async () => {
    completeSimple.mockResolvedValue(toolCall('submit_plan', { milestones: roadmap.milestones }))

    await designRoadmap(profile)

    const [, context] = completeSimple.mock.calls[0]
    expect(context.systemPrompt).toBe(ROADMAP_SYSTEM)
    expect(context.messages[0].content).toBe(ROADMAP_USER)
    expect(context.tools[0].name).toBe('submit_plan')
  })

  it('sends the unit prompt text to the model', async () => {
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
    expect(context.messages[0].content).toBe(UNIT_USER)
    expect(context.tools[0].name).toBe('submit_unit')
  })
})
