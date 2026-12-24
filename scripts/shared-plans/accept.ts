import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { getLanguage } from '../../src/lang-app/config'
import { sharedProfile } from '../../src/lang-app/plan/sharedPlans'
import { validateRoadmap, validateUnit } from '../../src/lang-app/plan/validatePlan'
import type { DesignedPlan } from '../../src/lang-app/memory/types'
import { planDirOf, readJson, writeAcceptedRoadmap } from './common'

const USAGE = 'Usage: accept.ts <data/shared-plans/<language>/<goalId>__<levelId>> --designed-by <text>'

function main(): boolean {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { 'designed-by': { type: 'string' }, help: { type: 'boolean', default: false } },
  })
  if (values.help) {
    console.log(USAGE)
    return true
  }
  const designedBy = values['designed-by']?.trim()
  if (positionals.length !== 1 || !designedBy) {
    throw new Error(USAGE)
  }
  const { dir, language, goalId, levelId } = planDirOf(positionals[0])
  if (!getLanguage(language)) throw new Error(`${language} is not a language in src/lang-app/config.ts.`)
  const profile = sharedProfile({ goalId, levelId })
  if (!profile) throw new Error(`${goalId} / ${levelId} are not option ids in src/lang-app/plan/options.ts.`)

  const errors: string[] = []
  let roadmap: DesignedPlan | undefined
  let unit: { unitId: string; detail: unknown } | undefined

  const rawRoadmap = readJson(join(dir, 'roadmap.raw.json'))
  if (rawRoadmap !== undefined) {
    const result = validateRoadmap(rawRoadmap, profile, designedBy)
    if (result.ok) roadmap = result.value
    else errors.push(...result.errors.map(e => `roadmap.raw.json: ${e}`))
  }

  const rawUnit = readJson(join(dir, 'unit.raw.json'))
  if (rawUnit !== undefined) {
    const against = roadmap ?? (readJson(join(dir, 'roadmap.json')) as DesignedPlan | undefined)
    if (!against) {
      errors.push('unit.raw.json: there is no accepted roadmap to check it against')
    } else {
      const unitId = against.milestones[0].units[0].id
      const result = validateUnit(rawUnit, against, unitId)
      if (result.ok) unit = { unitId, detail: result.value }
      else errors.push(...result.errors.map(e => `unit.raw.json: ${e}`))
    }
  }

  if (rawRoadmap === undefined && rawUnit === undefined) errors.push('there is no roadmap.raw.json or unit.raw.json in the directory')

  if (errors.length > 0) {
    for (const e of errors) console.error(e)
    return false
  }
  if (roadmap) {
    const written = writeAcceptedRoadmap(dir, roadmap)
    if (!written.ok) {
      console.error(written.error)
      return false
    }
    console.log(written.message)
  }
  if (unit) {
    writeFileSync(join(dir, 'unit.json'), JSON.stringify(unit, null, 2) + '\n')
    console.log(`wrote ${join(dir, 'unit.json')} (unit ${unit.unitId})`)
  }
  return true
}

try {
  process.exit(main() ? 0 : 1)
} catch (err) {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
}
