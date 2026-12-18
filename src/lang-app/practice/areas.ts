import { itemLabel } from './summary'
import { areasToWorkOn } from './session'
import type { PracticeStore } from './store'

export const PRACTICE_AREAS_TRIGGER = '__practice_areas__'
export const PRACTICE_AREAS_MESSAGE = "Let's work on the areas from my practice session."

export async function loadPracticeAreasBlock(
  store: PracticeStore,
  userId: string,
  sessionId: string,
): Promise<string | null> {
  const session = await store.getById(userId, sessionId)
  if (!session || session.finishedAt === null) return null
  const areas = areasToWorkOn(session)
  if (areas.length === 0) return null

  const lines = areas.map((area) => {
    const item = session.items.find((i) => i.id === area.causeItemId)
    const misses = area.misses
      .map((m) => `  - answered "${m.answer}", correct form "${m.correctForm}": ${m.missNote}`)
      .join('\n')
    return `- ${item ? itemLabel(item) : area.causeItemId}\n${misses}`
  })

  return `## Areas to work on

The learner just finished a practice session and these are the areas their mistakes came from:
${lines.join('\n')}

When the user's first message is "${PRACTICE_AREAS_TRIGGER}" or "${PRACTICE_AREAS_MESSAGE}", open by naming these areas in one or two sentences, teach the first one now (a short lesson card, then exercises on it), then continue the lesson.`
}
