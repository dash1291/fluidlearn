import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { writeAcceptedRoadmap } from './common'

const dirs: string[] = []
function planDir(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'accept-'))
  dirs.push(dir)
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
  return dir
}
afterEach(() => dirs.splice(0).forEach(d => rmSync(d, { recursive: true, force: true })))

const before = { milestones: ['old'] }
const after = { milestones: ['new'] }
const text = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const read = (dir: string, name: string) => readFileSync(join(dir, name), 'utf8')

describe('writeAcceptedRoadmap', () => {
  it('refuses a changed roadmap while a raw unit exists, and leaves every file as it was', () => {
    const dir = planDir({
      'roadmap.json': text(before),
      'unit.raw.json': '{"raw":true}',
      'unit.json': '{"unitId":"m1u1"}',
    })

    const result = writeAcceptedRoadmap(dir, after)

    expect(result).toEqual({ ok: false, error: expect.stringContaining('unit.raw.json was written for the previous roadmap') })
    expect(read(dir, 'roadmap.json')).toBe(text(before))
    expect(read(dir, 'unit.raw.json')).toBe('{"raw":true}')
    expect(read(dir, 'unit.json')).toBe('{"unitId":"m1u1"}')
  })

  it('replaces a changed roadmap and removes the unit files written for the old one', () => {
    const dir = planDir({ 'roadmap.json': text(before), 'unit.json': '{"unitId":"m1u1"}', 'unit.prompt.md': 'prompt' })

    const result = writeAcceptedRoadmap(dir, after)

    expect(result).toMatchObject({ ok: true, message: expect.stringContaining('removed unit.json and unit.prompt.md') })
    expect(read(dir, 'roadmap.json')).toBe(text(after))
    expect(existsSync(join(dir, 'unit.json'))).toBe(false)
    expect(existsSync(join(dir, 'unit.prompt.md'))).toBe(false)
  })

  it('writes an unchanged roadmap and keeps the unit files', () => {
    const dir = planDir({ 'roadmap.json': text(before), 'unit.raw.json': '{"raw":true}', 'unit.json': '{"unitId":"m1u1"}' })

    const result = writeAcceptedRoadmap(dir, before)

    expect(result).toEqual({ ok: true, message: `wrote ${join(dir, 'roadmap.json')}` })
    expect(read(dir, 'unit.json')).toBe('{"unitId":"m1u1"}')
    expect(read(dir, 'unit.raw.json')).toBe('{"raw":true}')
  })

  it('writes a first roadmap when none exists, even with a raw unit waiting', () => {
    const dir = planDir({ 'unit.raw.json': '{"raw":true}' })

    expect(writeAcceptedRoadmap(dir, after)).toMatchObject({ ok: true })
    expect(read(dir, 'roadmap.json')).toBe(text(after))
  })
})
