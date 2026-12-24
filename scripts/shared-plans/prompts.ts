import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { getLanguage } from '../../src/lang-app/config'
import { roadmapPrompt, SUBMIT_PLAN, SUBMIT_UNIT, unitPrompt } from '../../src/lang-app/plan/designerSpec'
import type { DesignerPrompt } from '../../src/lang-app/plan/designerSpec'
import { GOAL_OPTIONS, LEVEL_OPTIONS } from '../../src/lang-app/plan/options'
import { sharedProfile } from '../../src/lang-app/plan/sharedPlans'
import { validateRoadmap } from '../../src/lang-app/plan/validatePlan'
import { comboName, DATA_ROOT, readJson } from './common'
import type { DesignedPlan } from '../../src/lang-app/memory/types'

function promptFile(prompt: DesignerPrompt, tool: string, schema: unknown, rawPath: string): string {
  return `# System prompt

${prompt.system}

# User prompt

${prompt.user}

# Output

Do not call a tool. Write the arguments you would pass to ${tool} as one JSON object to ${rawPath}. The file holds only that JSON object, with no commentary and no code fence. It must satisfy this schema, including every minItems and maxItems:

${JSON.stringify(schema, null, 2)}
`
}

const USAGE = 'Usage: prompts.ts --language <code> [--goal <id> --level <id>] [--unit]'

function main() {
  const { values } = parseArgs({
    options: {
      language: { type: 'string' },
      goal: { type: 'string' },
      level: { type: 'string' },
      unit: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })
  if (values.help) {
    console.log(USAGE)
    return
  }
  const language = values.language ? getLanguage(values.language) : undefined
  if (!language) {
    throw new Error('--language must be one of the codes in src/lang-app/config.ts.')
  }
  const goals = GOAL_OPTIONS.filter(g => !values.goal || g.id === values.goal)
  const levels = LEVEL_OPTIONS.filter(l => !values.level || l.id === values.level)
  if (goals.length === 0) throw new Error(`Unknown goal id ${values.goal}.`)
  if (levels.length === 0) throw new Error(`Unknown level id ${values.level}.`)

  for (const goal of goals) {
    for (const level of levels) {
      const profile = sharedProfile({ goalId: goal.id, levelId: level.id })
      if (!profile) throw new Error(`No shared profile for ${goal.id} / ${level.id}.`)
      const full = { language: language.code, languageName: language.name, ...profile }
      const dir = join(DATA_ROOT, language.code, comboName(goal.id, level.id))

      if (!values.unit) {
        mkdirSync(dir, { recursive: true })
        const rawPath = join(dir, 'roadmap.raw.json')
        writeFileSync(join(dir, 'roadmap.prompt.md'), promptFile(roadmapPrompt(full), 'submit_plan', SUBMIT_PLAN.parameters, rawPath))
        console.log(`${join(dir, 'roadmap.prompt.md')}`)
        continue
      }

      const stored = readJson(join(dir, 'roadmap.json'))
      if (!stored) continue
      const checked = validateRoadmap(stored, full, (stored as DesignedPlan).designedBy)
      if (!checked.ok) throw new Error(`${join(dir, 'roadmap.json')} is not valid: ${checked.errors.join('; ')}`)
      const roadmap = checked.value
      const first = roadmap.milestones[0].units[0].id
      const plan = {
        pronunciationRules: roadmap.pronunciationRules,
        milestones: roadmap.milestones.map(m => ({
          ...m,
          status: 'pending' as const,
          units: m.units.map(u => ({ ...u, status: 'pending' as const })),
        })),
      }
      const rawPath = join(dir, 'unit.raw.json')
      writeFileSync(join(dir, 'unit.prompt.md'), promptFile(unitPrompt(full, plan, first), 'submit_unit', SUBMIT_UNIT.parameters, rawPath))
      console.log(`${join(dir, 'unit.prompt.md')} (unit ${first})`)
    }
  }
}

try {
  main()
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
