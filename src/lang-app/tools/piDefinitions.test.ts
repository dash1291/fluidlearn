import { describe, expect, it, vi } from 'vitest'
import { createLanguageTools } from './piDefinitions'
import { createMemoryDesignStore } from '@/lang-app/plan/designStore'
import { detail, roadmap } from '@/lang-app/plan/fixtures'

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

describe('plan tools', () => {
  const planArgs = { goal: 'order food', isDefault: false, level: 'beginner' }
  const setup = () => {
    const sent: { toolName: string; args: Record<string, unknown> }[] = []
    const store = createMemoryDesignStore()
    const designers = {
      roadmap: vi.fn().mockResolvedValue(roadmap),
      plan: vi.fn().mockResolvedValue({ ...roadmap, milestones: [] }),
      expand: vi.fn().mockResolvedValue(detail),
    }
    const tool = (name: string, ctx: Parameters<typeof createLanguageTools>[1]) =>
      createLanguageTools(e => sent.push(e as never), { language: 'kannada', designers, ...ctx }).find(t => t.name === name)!
    return { sent, store, designers, tool }
  }

  it('set_learning_plan saves the roadmap and sends it without first-unit detail', async () => {
    const { sent, store, designers, tool } = setup()

    await tool('set_learning_plan', { design: { store, userId: 'u' } }).execute('c1', planArgs as never)

    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'roadmap', roadmap })
    expect(sent[0].args).toEqual(roadmap)
    expect(designers.expand).not.toHaveBeenCalled()
    expect(designers.plan).not.toHaveBeenCalled()
  })

  it('set_learning_plan marks the row failed and returns designFailed when the designer fails', async () => {
    const { sent, store, designers, tool } = setup()
    designers.roadmap.mockRejectedValue(new Error('boom'))
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const result = await tool('set_learning_plan', { design: { store, userId: 'u' } }).execute('c1', planArgs as never)

    expect(await store.getDesign('u', 'kannada')).toMatchObject({ status: 'failed' })
    expect(sent[0].args).toEqual({ goal: 'order food', level: 'beginner', designFailed: true })
    expect(result.terminate).toBe(true)
  })

  it('set_learning_plan designs the whole plan inline without a user', async () => {
    const { sent, designers, tool } = setup()

    await tool('set_learning_plan', {}).execute('c1', planArgs as never)

    expect(designers.plan).toHaveBeenCalledTimes(1)
    expect(designers.roadmap).not.toHaveBeenCalled()
    expect(sent[0].args).toEqual({ ...roadmap, milestones: [] })
  })

  it('update_learning_plan returns the next unit id without expanding it', async () => {
    const { sent, store, designers, tool } = setup()
    const plan = JSON.parse(JSON.stringify(roadmap))
    plan.milestones = plan.milestones.map((m: { units: object[] }) => ({ ...m, status: 'in_progress', units: m.units.map(u => ({ ...u, status: 'pending' })) }))
    plan.currentMilestoneId = 'm1'
    plan.currentUnitId = 'm1u1'

    await tool('update_learning_plan', { plan, design: { store, userId: 'u' } }).execute('c1', { completedUnitId: 'm1u1' } as never)

    expect(sent[0].args).toEqual({ completedUnitId: 'm1u1', nextUnitId: 'm1u2' })
    expect(designers.expand).not.toHaveBeenCalled()
  })
})
