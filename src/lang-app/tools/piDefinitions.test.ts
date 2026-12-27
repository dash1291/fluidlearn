import { describe, expect, it, vi } from 'vitest'
import { createLanguageTools } from './piDefinitions'
import { roadmap } from '@/lang-app/plan/fixtures'
import { emptyMemoryData } from '@/lang-app/memory/progress'
import type { LanguageMemoryData } from '@/lang-app/memory/types'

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
    const tool = (name: string, ctx: Parameters<typeof createLanguageTools>[1] = {}) =>
      createLanguageTools(e => sent.push(e as never), { language: 'kannada', ...ctx }).find(t => t.name === name)!
    return { sent, tool }
  }

  it('set_learning_plan returns the request as card args and waits for the user', async () => {
    const { sent, tool } = setup()
    const args = { ...planArgs, timeAvailable: '6 weeks', notes: 'visiting family', goalOptionId: 'travel', levelOptionId: 'beginner' }

    const result = await tool('set_learning_plan').execute('c1', args as never)

    expect(sent[0]).toMatchObject({ toolName: 'set_learning_plan', args })
    expect(result.terminate).toBe(true)
  })

  it('update_learning_plan returns the next unit id', async () => {
    const { sent, tool } = setup()
    const plan = JSON.parse(JSON.stringify(roadmap))
    plan.milestones = plan.milestones.map((m: { units: object[] }) => ({ ...m, status: 'in_progress', units: m.units.map(u => ({ ...u, status: 'pending' })) }))
    plan.currentMilestoneId = 'm1'
    plan.currentUnitId = 'm1u1'

    await tool('update_learning_plan', { plan }).execute('c1', { completedUnitId: 'm1u1' } as never)

    expect(sent[0].args).toEqual({ completedUnitId: 'm1u1', nextUnitId: 'm1u2' })
  })
})

describe('vocabulary writes', () => {
  const run = async (name: string, args: unknown, memory?: (c: (d: LanguageMemoryData) => LanguageMemoryData | null) => Promise<unknown>) => {
    const tool = createLanguageTools(() => {}, { language: 'tamil', memory }).find(t => t.name === name)!
    return tool.execute('c1', args as never)
  }
  const written = () => {
    let data = emptyMemoryData()
    const memory = vi.fn(async (change: (d: LanguageMemoryData) => LanguageMemoryData | null) => {
      data = change(data) ?? data
    })
    return { memory, data: () => data }
  }

  it('show_vocabulary records its words', async () => {
    const w = written()
    await run('show_vocabulary', { words: [{ word: 'vanakkam', tts_text: 'வணக்கம்', translation: 'hello' }, { word: 'nandri', tts_text: 'நன்றி', translation: 'thanks', pronunciation: 'nan-dri' }] }, w.memory)
    expect(Object.keys(w.data().vocabulary!)).toEqual(['vanakkam', 'nandri'])
    expect(w.data().vocabulary!.nandri.pronunciation).toBe('nan-dri')
  })

  it('show_lesson records its example words and writes nothing without examples', async () => {
    const w = written()
    await run('show_lesson', { title: 't', content: 'c', examples: [{ native: 'mane', translation: 'house' }] }, w.memory)
    expect(w.data().vocabulary!.mane.translation).toBe('house')
    const none = written()
    await run('show_lesson', { title: 't', content: 'c' }, none.memory)
    expect(none.memory).not.toHaveBeenCalled()
  })

  it('still shows the card when the write fails', async () => {
    const memory = vi.fn().mockRejectedValue(new Error('down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await run('show_vocabulary', { words: [{ word: 'a', tts_text: 'அ', translation: 'b' }, { word: 'c', tts_text: 'ஆ', translation: 'd' }] }, memory)
    expect(res.content[0]).toMatchObject({ text: 'Displayed to user.' })
  })
})
