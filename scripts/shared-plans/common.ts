import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'

export const DATA_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'shared-plans')

export const comboName = (goalId: string, levelId: string) => `${goalId}__${levelId}`

export interface PlanDir {
  dir: string
  language: string
  goalId: string
  levelId: string
}

// <root>/<language>/<goalId>__<levelId>
export function planDirOf(dir: string): PlanDir {
  const parts = dir.replace(/\/+$/, '').split('/')
  const name = parts[parts.length - 1]
  const language = parts[parts.length - 2]
  const [goalId, levelId, ...rest] = name.split('__')
  if (!language || !goalId || !levelId || rest.length > 0) {
    throw new Error(`${dir} is not a <language>/<goalId>__<levelId> directory.`)
  }
  return { dir, language, goalId, levelId }
}

export function listPlanDirs(root: string, language?: string): PlanDir[] {
  if (!existsSync(root)) return []
  const out: PlanDir[] = []
  for (const lang of readdirSync(root).sort()) {
    if (language && lang !== language) continue
    const langDir = join(root, lang)
    if (!statSync(langDir).isDirectory()) continue
    for (const name of readdirSync(langDir).sort()) {
      const dir = join(langDir, name)
      if (!statSync(dir).isDirectory()) continue
      if (existsSync(join(dir, 'roadmap.json')) || existsSync(join(dir, 'unit.json'))) out.push(planDirOf(dir))
    }
  }
  return out
}

export function readJson(path: string): unknown {
  if (!existsSync(path)) return undefined
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (err) {
    throw new Error(`${path} is not valid JSON: ${err instanceof Error ? err.message : err}`)
  }
}

export type RoadmapWrite = { ok: true; message: string } | { ok: false; error: string }

// A unit file is only valid for the roadmap it was written against, so a changed
// roadmap refuses a raw unit and removes the accepted one.
export function writeAcceptedRoadmap(dir: string, roadmap: unknown): RoadmapWrite {
  const path = join(dir, 'roadmap.json')
  const changed = existsSync(path) && !isDeepStrictEqual(readJson(path), roadmap)
  if (changed && existsSync(join(dir, 'unit.raw.json'))) {
    return {
      ok: false,
      error:
        'unit.raw.json was written for the previous roadmap: delete it, accept the roadmap, run prompts.ts --unit and write the unit again',
    }
  }
  let message = `wrote ${path}`
  if (changed) {
    const stale = ['unit.json', 'unit.prompt.md'].filter(name => existsSync(join(dir, name)))
    for (const name of stale) rmSync(join(dir, name))
    if (stale.length > 0) message += `; removed ${stale.join(' and ')}, written for the previous roadmap`
  }
  writeFileSync(path, JSON.stringify(roadmap, null, 2) + '\n')
  return { ok: true, message }
}
