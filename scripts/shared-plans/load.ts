import { parseArgs } from 'node:util'
import { listPlanDirs, DATA_ROOT } from './common'
import { describeDryRun, formatResult, loadPlan } from './loadPlans'

async function main(): Promise<boolean> {
  const { values } = parseArgs({
    options: { language: { type: 'string' }, write: { type: 'boolean', default: false }, help: { type: 'boolean', default: false } },
  })
  if (values.help) {
    console.log('Usage: load.ts [--language <code>] [--write]')
    return true
  }
  const dirs = listPlanDirs(DATA_ROOT, values.language)

  if (!values.write) {
    console.log(`Dry run: ${dirs.length} combination(s) with accepted files under ${DATA_ROOT}. Nothing is written.`)
    for (const entry of dirs) console.log(describeDryRun(entry))
    return true
  }

  const { createAdminClient } = await import('../../src/lib/supabase/admin')
  const { createSupabaseSharedPlanStore } = await import('../../src/lang-app/plan/sharedPlans')
  const supabase = createAdminClient()
  if (!supabase) throw new Error('--write needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in the environment.')
  const store = createSupabaseSharedPlanStore(supabase)

  let allOk = true
  for (const entry of dirs) {
    const result = await loadPlan(store, entry)
    console.log(formatResult(entry, result))
    if (result.roadmap?.status === 'failed' || result.unit?.status === 'failed') allOk = false
  }
  return allOk
}

main().then(
  ok => process.exit(ok ? 0 : 1),
  err => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  },
)
