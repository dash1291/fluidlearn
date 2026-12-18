import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { getSystemPrompt } from '../../src/lang-app/system-prompt'
import { KANNADA_LEMMAS, renderKannadaVerbTable } from '../../src/lang-app/reference/kannada-verbs'
import type { VerbForm } from '../../src/lang-app/reference/verb-form'
import { verbReferenceFor } from '../../src/lang-app/reference/verb-reference'
import { LANGUAGES, type LanguageSettings } from './languages'
import { scoreAnswer } from './score'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))

type Variant = 'baseline' | 'none' | 'table' | 'rules'
type Split = 'table' | 'heldout' | 'all'

interface SplitFile {
  table: string[]
  heldout: string[]
}

export interface Usage {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens: number
  cache_read_input_tokens: number
}

export interface Row {
  lemma: string
  gloss: string
  tense: string
  person: string
  person_detail: string
  register: string
  split: Split
  accepted: string[]
  answer: string
  correct: boolean
  usage: Usage
  cost: number
  meta?: Record<string, unknown>
  error?: string
}

type Ask = (
  system: string,
  user: string,
  cell: VerbForm,
) => Promise<{ answer: string; usage: Usage; cost?: number; meta?: Record<string, unknown> }>

const ZERO_USAGE: Usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 }

export function buildUserPrompt(cell: VerbForm, language: LanguageSettings): string {
  const register = cell.register === 'spoken' ? 'spoken (colloquial)' : 'written (literary)'
  return [
    `Verb: ${cell.headword ?? cell.lemma} (${cell.gloss})`,
    `Tense or mood: ${cell.tense}`,
    `Person: ${cell.person_detail}`,
    `Register: ${register}`,
    '',
    `Give this one verb form. Answer in ${language.name} script only.`,
  ].join('\n')
}

// USD per million tokens; same prices as TUTOR_MODEL in src/lang-app/models.ts, which pulls in a package tsx cannot load.
const PRICE = { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 }

export function costOf(usage: Usage): number {
  const c = PRICE
  return (
    (usage.input_tokens * c.input +
      usage.output_tokens * c.output +
      usage.cache_read_input_tokens * c.cacheRead +
      usage.cache_creation_input_tokens * c.cacheWrite) /
    1_000_000
  )
}

function stubAsk(mode: 'correct' | 'wrong', language: LanguageSettings): Ask {
  return async (_system, _user, cell) => ({ answer: mode === 'correct' ? cell.native[0] : language.wrongAnswer, usage: ZERO_USAGE })
}

const formSchema = (language: LanguageSettings) => ({
  type: 'object',
  properties: { form: { type: 'string', description: `The verb form in ${language.name} script only` } },
  required: ['form'],
  additionalProperties: false,
})

interface OpenRouterResponse {
  choices?: { message?: { content?: string } }[]
  provider?: string
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    cost?: number
    prompt_tokens_details?: { cached_tokens?: number }
    completion_tokens_details?: { reasoning_tokens?: number }
  }
}

function openRouterAsk(model: string, language: LanguageSettings): Ask {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new Error('OPENROUTER_API_KEY is not set')
  return async (system, user) => {
    const body = JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'form', strict: true, schema: formSchema(language) } },
      usage: { include: true },
    })
    let text = ''
    for (let attempt = 0; ; attempt++) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(180_000),
      })
      text = await res.text()
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        await new Promise(r => setTimeout(r, 1000 * 2 ** attempt))
        continue
      }
      if (!res.ok) throw new Error(`openrouter ${res.status}: ${text.slice(0, 300)}`)
      break
    }
    let form: unknown
    let parsed: OpenRouterResponse = {}
    try {
      parsed = JSON.parse(text) as OpenRouterResponse
      form = (JSON.parse(parsed.choices?.[0]?.message?.content ?? '') as { form?: unknown }).form
    } catch {
      form = undefined
    }
    if (typeof form !== 'string') throw new Error(`no form in response: ${text.slice(0, 300)}`)
    const u = parsed.usage ?? {}
    const reasoning = u.completion_tokens_details?.reasoning_tokens
    return {
      answer: form,
      usage: {
        ...ZERO_USAGE,
        input_tokens: u.prompt_tokens ?? 0,
        output_tokens: u.completion_tokens ?? 0,
        cache_read_input_tokens: u.prompt_tokens_details?.cached_tokens ?? 0,
      },
      cost: u.cost,
      meta: { provider: parsed.provider, ...(reasoning !== undefined ? { reasoning_tokens: reasoning } : {}) },
    }
  }
}

// Runs on the Claude Code CLI login (subscription). The API key and OAuth token are removed from the child environment.
function claudeCliAsk(model: string, language: LanguageSettings): Ask {
  const env = { ...process.env }
  delete env.ANTHROPIC_API_KEY
  delete env.ANTHROPIC_OAUTH_TOKEN
  delete env.ANTHROPIC_AUTH_TOKEN
  return async (system, user) => {
    const { stdout } = await execFileAsync(
      'claude',
      [
        '-p',
        '--safe-mode',
        '--no-session-persistence',
        '--tools',
        '',
        '--model',
        model,
        '--system-prompt',
        system,
        '--json-schema',
        JSON.stringify(formSchema(language)),
        '--output-format',
        'json',
        user,
      ],
      { env, maxBuffer: 20 * 1024 * 1024, timeout: 180_000 },
    )
    const result = JSON.parse(stdout) as {
      is_error?: boolean
      result?: string
      structured_output?: { form?: string }
      total_cost_usd?: number
      usage?: Partial<Usage>
      apiKeySource?: string
    }
    if (result.is_error) throw new Error(`cli error: ${result.result ?? 'unknown'}`)
    const form = result.structured_output?.form
    if (typeof form !== 'string') throw new Error(`no form in response: ${stdout.slice(0, 300)}`)
    return { answer: form, usage: { ...ZERO_USAGE, ...result.usage }, cost: result.total_cost_usd, meta: { apiKeySource: result.apiKeySource } }
  }
}

function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function sampleCells(cells: VerbForm[], split: SplitFile, n: number, seed: number, registers: string[]): VerbForm[] {
  const rand = mulberry32(seed)
  const perStratum = Math.floor(n / (2 * registers.length))
  const out: VerbForm[] = []
  for (const part of ['table', 'heldout'] as const) {
    for (const register of registers) {
      const pool = cells.filter(c => c.register === register && split[part].includes(c.lemma))
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
      }
      out.push(...pool.slice(0, perStratum))
    }
  }
  return out
}

// Seeded pick spread over tenses (round robin) and verbs (at most maxPerVerb cells each).
export function sampleSpread(cells: VerbForm[], n: number, seed: number, maxPerVerb = 3): VerbForm[] {
  const rand = mulberry32(seed)
  const shuffle = <T,>(a: T[]): T[] => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const tenses = [...new Set(cells.map(c => c.tense))]
  const pools = new Map(tenses.map(t => [t, shuffle(cells.filter(c => c.tense === t))]))
  const perVerb = new Map<string, number>()
  const out: VerbForm[] = []
  while (out.length < n) {
    let progressed = false
    for (const t of tenses) {
      if (out.length >= n) break
      const pool = pools.get(t)!
      const i = pool.findIndex(c => (perVerb.get(c.lemma) ?? 0) < maxPerVerb)
      if (i < 0) continue
      const [c] = pool.splice(i, 1)
      perVerb.set(c.lemma, (perVerb.get(c.lemma) ?? 0) + 1)
      out.push(c)
      progressed = true
    }
    if (!progressed) break
  }
  return out
}

export function formatReport(rows: Row[]): string {
  const lines: string[] = []
  const line = (label: string, subset: Row[]) => {
    const ok = subset.filter(r => r.correct).length
    const pct = subset.length ? Math.round((ok / subset.length) * 100) : 0
    lines.push(`${label.padEnd(24)} ${ok} of ${subset.length}, ${pct}%`)
  }
  line('all', rows)
  if (rows.length > 0 && rows.every(r => r.split === 'all')) {
    for (const tense of [...new Set(rows.map(r => r.tense))]) line(`  ${tense}`, rows.filter(r => r.tense === tense))
    return lines.join('\n')
  }
  for (const split of ['table', 'heldout'] as const) {
    line(split, rows.filter(r => r.split === split))
    for (const register of (['spoken', 'written'] as const).filter(g => rows.some(r => r.register === g))) {
      line(`  ${split} / ${register}`, rows.filter(r => r.split === split && r.register === register))
    }
  }
  return lines.join('\n')
}

function referenceFor(language: string, variant: Variant, split?: SplitFile): string | undefined {
  if (variant === 'rules') {
    const reference = verbReferenceFor(language)
    if (!reference) throw new Error(`${language} has no verb-form reference`)
    return reference
  }
  if (variant === 'table') {
    if (language !== 'kannada') throw new Error(`the table variant is only built for kannada`)
    return renderKannadaVerbTable(split ? split.table : KANNADA_LEMMAS)
  }
  return undefined
}

export async function runEval(opts: {
  language: string
  variant: Variant
  concurrency: number
  maxCost: number
  cells: VerbForm[]
  allCells?: VerbForm[]
  split?: SplitFile
  ask: Ask
  logPath?: string
}): Promise<{ rows: Row[]; cost: number; stopped: boolean }> {
  const language = LANGUAGES[opts.language]
  const referenceText = referenceFor(opts.language, opts.variant, opts.split)
  const system = getSystemPrompt(opts.language, language.name, null, referenceText)
  const splitOf = (lemma: string): Split => (!opts.split ? 'all' : opts.split.table.includes(lemma) ? 'table' : 'heldout')
  const cells = opts.cells
  const otherForms = (cell: VerbForm): string[] =>
    (opts.allCells ?? opts.cells)
      .filter(c => c.lemma === cell.lemma && c.tense === cell.tense && c.register === cell.register && c !== cell)
      .flatMap(c => c.native)
  const rows: Row[] = []
  let cost = 0
  let stopped = false
  let next = 0

  const one = async (cell: VerbForm) => {
    const base = {
      lemma: cell.lemma,
      gloss: cell.gloss,
      tense: cell.tense,
      person: cell.person,
      person_detail: cell.person_detail,
      register: cell.register,
      split: splitOf(cell.lemma),
      accepted: cell.native,
    }
    let row: Row
    try {
      const { answer, usage, cost: reported, meta } = await opts.ask(system, buildUserPrompt(cell, language), cell)
      row = { ...base, answer, correct: scoreAnswer(answer, cell.native, otherForms(cell), language.canonical), usage, cost: reported ?? costOf(usage), meta }
    } catch (e) {
      row = { ...base, answer: '', correct: false, usage: ZERO_USAGE, cost: 0, error: String(e) }
    }
    cost += row.cost
    rows.push(row)
    if (opts.logPath) appendFileSync(opts.logPath, JSON.stringify({ system_prompt_chars: system.length, ...row }) + '\n')
  }

  const worker = async () => {
    while (next < cells.length) {
      if (cost >= opts.maxCost) {
        stopped = true
        return
      }
      await one(cells[next++])
    }
  }

  // The first request alone writes the prompt cache; the rest then read it.
  if (cells.length > 0) await one(cells[next++])
  await Promise.all(Array.from({ length: opts.concurrency }, worker))
  return { rows, cost, stopped }
}

export function rescoreReport(logPath: string, cells: VerbForm[], language: LanguageSettings, split?: SplitFile): string {
  const key = (c: { lemma: string; tense: string; person_detail: string; register: string }) =>
    `${c.lemma}|${c.tense}|${c.person_detail}|${c.register}`
  const old = readFileSync(logPath, 'utf8').trim().split('\n').map(l => JSON.parse(l) as Row)
  const inKey = old.filter(r => cells.some(c => key(c) === key(r)))
  const rows = inKey.map(r => {
    const cell = cells.find(c => key(c) === key(r))!
    const others = cells
      .filter(c => c.lemma === cell.lemma && c.tense === cell.tense && c.register === cell.register && c !== cell)
      .flatMap(c => c.native)
    return { ...r, accepted: cell.native, split: (!split ? 'all' : split.table.includes(r.lemma) ? 'table' : 'heldout') as Split, correct: scoreAnswer(r.answer, cell.native, others, language.canonical) }
  })
  const changed = rows.filter((r, i) => r.correct !== inKey[i].correct)
  return [
    `rescore of ${logPath}`,
    `rows no longer in the key (left out): ${old.length - inKey.length}`,
    formatReport(rows),
    `changed verdicts: ${changed.length}`,
    ...changed.map(r => `  ${r.lemma} ${r.tense} ${r.person_detail} ${r.register}: answer ${r.answer}, accepted ${r.accepted.join('/')}, now ${r.correct ? 'right' : 'wrong'}`),
  ].join('\n')
}

async function main() {
  const { values } = parseArgs({
    options: {
      language: { type: 'string', default: 'kannada' },
      model: { type: 'string', default: 'claude-sonnet-5' },
      variant: { type: 'string', default: 'table' },
      concurrency: { type: 'string', default: '4' },
      'max-cost': { type: 'string', default: '5' },
      sample: { type: 'string' },
      rescore: { type: 'string' },
      seed: { type: 'string', default: '1' },
      data: { type: 'string' },
      'sample-file': { type: 'string' },
      'spread-sample': { type: 'string' },
    },
  })
  const variant = values.variant as Variant
  if (!['baseline', 'none', 'table', 'rules'].includes(variant)) throw new Error('--variant must be none, baseline, table or rules')
  const model = values.model as string
  const languageCode = values.language as string
  const language = LANGUAGES[languageCode]
  if (!language) throw new Error(`--language must be one of ${Object.keys(LANGUAGES).join(', ')}`)
  const dir = join(HERE, language.dir)
  const cells = JSON.parse(readFileSync(join(dir, values.data ?? language.dataFile), 'utf8')) as VerbForm[]
  const split =
    values.data || !language.splitFile ? undefined : (JSON.parse(readFileSync(join(dir, language.splitFile), 'utf8')) as SplitFile)

  if (values.rescore) {
    console.log(rescoreReport(values.rescore, cells, language, split))
    return
  }

  let ask: Ask
  if (model === 'stub:correct') ask = stubAsk('correct', language)
  else if (model === 'stub:wrong') ask = stubAsk('wrong', language)
  else if (model.startsWith('openrouter:')) ask = openRouterAsk(model.slice('openrouter:'.length), language)
  else {
    if (!model.startsWith('claude-')) throw new Error(`no provider for model ${model}`)
    ask = claudeCliAsk(model, language)
  }

  // --sample-file lists cells by lemma|tense|person_detail|register; --spread-sample N writes one first when the file is absent.
  const cellKey = (c: { lemma: string; tense: string; person_detail: string; register: string }) =>
    `${c.lemma}|${c.tense}|${c.person_detail}|${c.register}`
  const pickCells = (): VerbForm[] => {
    if (values['sample-file']) {
      const path = join(dir, values['sample-file'])
      if (!existsSync(path)) {
        const picked = sampleSpread(cells, Number(values['spread-sample']), Number(values.seed))
        writeFileSync(path, JSON.stringify(picked.map(cellKey), null, 1) + '\n')
      }
      const keys = JSON.parse(readFileSync(path, 'utf8')) as string[]
      return keys.map(k => cells.find(c => cellKey(c) === k) ?? (() => { throw new Error(`sample cell not in data: ${k}`) })())
    }
    return values.sample && split ? sampleCells(cells, split, Number(values.sample), Number(values.seed), language.registers) : cells
  }

  mkdirSync(join(dir, 'runs'), { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const logPath = join(dir, 'runs', `${stamp}-${model.replace(/[:/]/g, '-')}-${variant}.jsonl`)
  writeFileSync(logPath, '')
  const { rows, cost, stopped } = await runEval({
    language: languageCode,
    variant,
    concurrency: Number(values.concurrency),
    maxCost: Number(values['max-cost']),
    cells: pickCells(),
    allCells: cells,
    split,
    ask,
    logPath,
  })
  console.log(`language ${languageCode}, model ${model}, variant ${variant}`)
  console.log(formatReport(rows))
  console.log(`errors: ${rows.filter(r => r.error).length}`)
  console.log(`cost from recorded usage: $${cost.toFixed(4)}${stopped ? ' (stopped at the cost limit)' : ''}`)
  console.log(`log: ${logPath}`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => {
    console.error(String(e))
    process.exit(1)
  })
}
