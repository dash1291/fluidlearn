import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildMemoryContext } from './context'
import { NOW, activeLearner, newLearner, planWithoutDetail } from './contextFixtures'

// Expected strings were produced by running LanguageMemoryStore.getContext() from
// 42c057a:src/lang-app/memory/store.ts over the blobs in contextFixtures.ts at NOW.
const EXPECTED_ACTIVE = "Sessions completed: 7\nInferred level: intermediate\nLearner preferences:\nUse romanisation only.\nKeep replies short.\nWords to revisit: தோசை, h, vendum, a, b, c, d, e\nDays since last session: 4\nCurrent goal: order food and chat with in-laws\nPronunciation rules (teach briefly in the first unit, then just correct against them):\n  - Retroflex ள் is tongue-curled\n  - Aspirated stops are plain in Tamil\nCulture and etiquette for this goal:\n  - Use the respectful form with elders\nRoadmap (▶ = in progress):\n✓ [m1] Greetings\n▶ [m2] Food\n    ▶ [m2u1] Ordering\n    ○ [m2u2] Paying\n○ [m3] Travel\nCurrent unit [m2u1]: Ordering\nObjectives:\n  - order a meal\n  - ask the price\nGoal phrases (what the learner must be able to say by the end):\n  - எனக்கு தோசை வேண்டும் (enakku dosai vendum) — I want a dosa [polite]\n  - எவ்வளவு (evvalavu) — how much\nRules the goal phrases run on:\n  * X-kku Y vendum — I want Y (builds on m1u1)\n    Trap: Do not use the nominative for the wanter\n    - அவனுக்கு தண்ணீர் வேண்டும் (avanukku thanneer vendum) — He wants water\n  * Y evvalavu — how much is Y\n\nAdditional vocabulary:\n  - சாம்பார் (saambaar) — sambar\nProduction tasks (learner must build these, they appear in no table):\n  1. Order two dosas\n  2. Ask the price of coffee\nDialogue for role-play:\n  Waiter: என்ன வேண்டும்? (enna vendum?) — What do you want?\nSuggested progression:\n  1. flashcards\n  2. fill blank\n  3. role play\nMastery criteria:\n  - orders unaided\n  - understands the price\nPitfalls for English speakers:\n  - Dropping the dative suffix\nFlag once to the learner if relevant:\n  - Regional word for tiffin"

const EXPECTED_NO_DETAIL = "Current goal: order food and chat with in-laws\nRoadmap (▶ = in progress):\n▶ [m1] Basics\n    ▶ [m1u1] Hello\n    ○ [m1u2] Bye\nCurrent unit [m1u1]: Hello\nObjectives:\n  - greet\nThis unit has no prepared phrases or progression; teach toward its objectives using your own judgement."

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => vi.useRealTimers())

describe('buildMemoryContext', () => {
  it('is null for no row', () => {
    expect(buildMemoryContext(null)).toBeNull()
  })

  it('is null for a new learner with no plan', () => {
    expect(buildMemoryContext(newLearner)).toBeNull()
    expect(buildMemoryContext({ ...newLearner, sessionCount: 0, learningPlan: null })).toBeNull()
  })

  it('matches the base commit output for a learner with words, preferences and a plan with unit detail', () => {
    expect(buildMemoryContext(activeLearner)).toBe(EXPECTED_ACTIVE)
  })

  it('matches the base commit output for a plan with no unit detail', () => {
    expect(buildMemoryContext(planWithoutDetail)).toBe(EXPECTED_NO_DETAIL)
  })
})
