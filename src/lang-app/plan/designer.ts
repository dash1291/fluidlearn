import { completeSimple, getEnvApiKey } from '@earendil-works/pi-ai'
import type { AssistantMessage, Tool } from '@earendil-works/pi-ai'
import { DESIGNER_MODEL } from '@/lang-app/models'
import type { DesignedPlan, LearningPlan, UnitDetail } from '@/lang-app/memory/types'
import { roadmapPrompt, SUBMIT_PLAN, SUBMIT_UNIT, toRoadmap, toUnitDetail, unitPrompt } from './designerSpec'
import type { LearnerProfile } from './designerSpec'

export type { LearnerProfile }

// Thinking tokens count against maxTokens, so effort is what keeps a call
// inside its budget. pi-ai cannot set effort for a model it does not know, so
// it is injected into the request payload.
const DESIGNER_EFFORT = process.env.DESIGNER_EFFORT ?? 'medium'

class DesignOverflow extends Error {}

// Streams of several minutes occasionally drop mid-way; one retry covers that.
// An overflow is deterministic, so it is not retried.
async function callDesigner(
  systemPrompt: string,
  userPrompt: string,
  tool: Tool,
  maxTokens: number,
): Promise<Record<string, unknown>> {
  try {
    return await callDesignerOnce(systemPrompt, userPrompt, tool, maxTokens)
  } catch (err) {
    if (err instanceof DesignOverflow) throw err
    console.warn('Curriculum design attempt failed, retrying once:', err instanceof Error ? err.message : err)
    return callDesignerOnce(systemPrompt, userPrompt, tool, maxTokens)
  }
}

async function callDesignerOnce(
  systemPrompt: string,
  userPrompt: string,
  tool: Tool,
  maxTokens: number,
): Promise<Record<string, unknown>> {
  const started = Date.now()
  const response: AssistantMessage = await completeSimple(
    DESIGNER_MODEL,
    {
      systemPrompt,
      messages: [{ role: 'user', content: userPrompt, timestamp: Date.now() }],
      tools: [tool],
    },
    {
      maxTokens,
      apiKey: getEnvApiKey('anthropic'),
      onPayload: payload => ({ ...(payload as Record<string, unknown>), output_config: { effort: DESIGNER_EFFORT } }),
    },
  )
  console.log(
    `[designer] ${tool.name}: ${Math.round((Date.now() - started) / 1000)}s, ${response.usage.input} in / ${response.usage.output} out, stop=${response.stopReason}`,
  )

  if (response.stopReason === 'error') {
    throw new Error(`Curriculum design failed: ${response.errorMessage ?? 'unknown error'}`)
  }
  if (response.stopReason === 'length') {
    throw new DesignOverflow('Curriculum design failed: the designer ran out of room before finishing.')
  }

  const call = response.content.find(
    (c): c is Extract<typeof c, { type: 'toolCall' }> => c.type === 'toolCall' && c.name === tool.name,
  )
  if (!call) {
    throw new Error(`Curriculum design failed: the designer did not call ${tool.name}.`)
  }
  return call.arguments
}

export async function expandUnit(
  profile: LearnerProfile,
  plan: Pick<LearningPlan, 'milestones' | 'pronunciationRules'>,
  unitId: string,
): Promise<UnitDetail> {
  const { system, user } = unitPrompt(profile, plan, unitId)
  return toUnitDetail(await callDesigner(system, user, SUBMIT_UNIT, 20_000))
}

export async function designRoadmap(profile: LearnerProfile): Promise<DesignedPlan> {
  const { system, user } = roadmapPrompt(profile)
  return toRoadmap(await callDesigner(system, user, SUBMIT_PLAN, 16_000), profile, DESIGNER_MODEL.id)
}

export async function designPlan(profile: LearnerProfile): Promise<DesignedPlan> {
  const roadmap = await designRoadmap(profile)
  const first = roadmap.milestones[0].units[0]
  first.detail = await expandUnit(
    profile,
    {
      pronunciationRules: roadmap.pronunciationRules,
      milestones: roadmap.milestones.map(m => ({
        ...m,
        status: 'pending' as const,
        units: m.units.map(u => ({ ...u, status: 'pending' as const })),
      })),
    },
    first.id,
  )
  return roadmap
}
