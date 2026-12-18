import { describe, expect, it } from 'vitest'
import { createWithItems, word } from './fixtures'
import { getPracticePrompt, practicePromptFromParams, PRACTICE_START_TRIGGER } from './prompt'
import { verbReferenceFor } from '../reference/verb-reference'
import { loadPracticeAreasBlock, PRACTICE_AREAS_TRIGGER } from './areas'
import { createMemoryPracticeStore } from './store'
import { getSystemPrompt } from '../system-prompt'

describe('practice prompt', () => {
  const prompt = getPracticePrompt({
    language: 'kannada',
    languageName: 'Kannada',
    material: '## Words and patterns stored for this learner\n\n- neeru = water\n\n## Past practice results\n\nSession 2026-12-10:',
    referenceTable: verbReferenceFor('kannada'),
  })

  it('carries the material and past-results sections', () => {
    expect(prompt).toContain('- neeru = water')
    expect(prompt).toContain('## Past practice results')
  })

  it('tells the tutor the material covers the whole Learn history and to spread the session across it', () => {
    expect(prompt).toContain("covers the learner's whole Learn history")
    expect(prompt).toContain('rather than only the latest stretch')
  })

  it('has the tutor choose 5 to 10 items, declare them with start_practice and point to Learn when there are too few', () => {
    expect(prompt).toContain('choose 5 to 10 items')
    expect(prompt).toContain('aiming for 10')
    expect(prompt).toContain('Declare the items with start_practice before the first question')
    expect(prompt).toContain('With fewer than 5 learned things to test, do not call start_practice')
    expect(prompt).toContain('point the learner to Learn')
  })

  it('lists declared items with their ids and says not to call start_practice again', () => {
    const started = getPracticePrompt({
      language: 'kannada',
      languageName: 'Kannada',
      declaredItems: [{ id: 'item-1', kind: 'word', word: 'neeru', translation: 'water' }],
    })
    expect(started).toContain('item-1: neeru (water)')
    expect(started).toContain('Do not call start_practice again')
    expect(started).not.toContain('Declare the items with start_practice before the first question')
    expect(practicePromptFromParams({ language: 'kannada', languageName: 'Kannada', declaredItems: [{ id: 'item-2', kind: 'word', word: 'mane', translation: 'house' }] })).toContain('item-2: mane (house)')
  })

  it('never lets the tutor call the session finished without the summary', () => {
    expect(prompt).toContain('Never tell the learner the session is finished unless record_practice_result')
  })

  it('has no due or new count', () => {
    expect(prompt).not.toMatch(/due today|are new to practice/)
  })

  it('states the recording rules and the start trigger', () => {
    expect(prompt).toContain('record_practice_result exactly once')
    expect(prompt).toContain('causeItemId')
    expect(prompt).toContain('missNote')
    expect(prompt).toContain(PRACTICE_START_TRIGGER)
  })

  it('says a re-asked question about a recorded item does not change its result', () => {
    expect(prompt).toContain('the result stays as recorded')
  })

  it('tells the tutor an off-list cause gets null and is refused', () => {
    expect(prompt).toContain('was not declared')
    expect(prompt).toContain('is refused')
  })

  it('includes the Kannada verb reference', () => {
    expect(prompt).toContain('Written Kannada verb forms')
  })

  it('does not mention Kannada in a Tamil practice prompt', () => {
    const tamil = getPracticePrompt({
      language: 'tamil',
      languageName: 'Tamil',
      referenceTable: verbReferenceFor('tamil'),
    })
    expect(tamil).toContain('verb reference')
    expect(tamil).not.toMatch(/kannada/i)
  })
})

describe('practice prompt learner preferences', () => {
  const base = { language: 'kannada', languageName: 'Kannada', material: null }

  it('renders the preferences and the apply-in-cards line', () => {
    const prompt = getPracticePrompt({ ...base, userPreferences: 'Use transliteration, not Kannada script.' })
    expect(prompt).toContain('Learner preferences:\nUse transliteration, not Kannada script.')
    expect(prompt).toContain('Apply these in every message and in the arguments of every exercise card.')
  })

  it('has no preferences block without preferences', () => {
    expect(getPracticePrompt(base)).not.toContain('Learner preferences')
    expect(getPracticePrompt({ ...base, userPreferences: null })).not.toContain('Learner preferences')
  })
})

describe('practice route params', () => {
  it('passes userPreferences from the request params into the prompt', () => {
    const prompt = practicePromptFromParams({
      language: 'kannada',
      languageName: 'Kannada',
      material: '## Past practice results\n\nnone',
      userPreferences: 'Use transliteration, not Kannada script.',
    })
    expect(prompt).toContain('Learner preferences:\nUse transliteration, not Kannada script.')
    expect(prompt).toContain('## Past practice results')
  })
})

describe('lesson prompt areas block', () => {
  async function finishedSession() {
    const store = createMemoryPracticeStore()
    const s = await createWithItems(store, 'u1', 'kannada', [word('a'), word('b')], 0)
    await store.save('u1', {
      ...s,
      results: [
        { itemId: 'word:b', correct: false, answer: 'x', correctForm: 'y', correction: 'c', causeItemId: 'word:a', missNote: 'mixed up', at: 1 },
        { itemId: 'word:a', correct: true, answer: 'a', correctForm: 'a', correction: '', causeItemId: null, missNote: '', at: 2 },
      ],
      finishedAt: 2,
      score: 1,
    })
    return { store, id: s.id }
  }

  it('is added only when a practice session id gives a block', async () => {
    const { store, id } = await finishedSession()
    const block = await loadPracticeAreasBlock(store, 'u1', id)

    const withBlock = getSystemPrompt('kannada', 'Kannada', null, undefined, block)
    expect(withBlock).toContain('## Areas to work on')
    expect(withBlock).toContain(PRACTICE_AREAS_TRIGGER)
    expect(withBlock).toContain('mixed up')
    expect(getSystemPrompt('kannada', 'Kannada', null)).not.toContain('Areas to work on')
  })

  it('gives no block for an unfinished session, a session with no areas, or an invalid id', async () => {
    const store = createMemoryPracticeStore()
    const open = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)
    const clean = await createWithItems(store, 'u1', 'kannada', [word('a')], 0)
    await store.save('u1', {
      ...clean,
      results: [{ itemId: 'word:a', correct: true, answer: 'a', correctForm: 'a', correction: '', causeItemId: null, missNote: '', at: 1 }],
      finishedAt: 1,
      score: 1,
    })

    expect(await loadPracticeAreasBlock(store, 'u1', open.id)).toBeNull()
    expect(await loadPracticeAreasBlock(store, 'u1', clean.id)).toBeNull()
    expect(await loadPracticeAreasBlock(store, 'u1', 'not-a-uuid')).toBeNull()
  })

  it('gives no block for another user\'s session', async () => {
    const { store, id } = await finishedSession()

    expect(await loadPracticeAreasBlock(store, 'u2', id)).toBeNull()
  })
})

describe('practice prompt Learn summary', () => {
  const base = { language: 'kannada', languageName: 'Kannada', material: null }

  it('includes the summary and the apply line before the preferences', () => {
    const prompt = getPracticePrompt({ ...base, learnSummary: 'Prefers romanization (not native script).', userPreferences: 'Be brief.' })
    expect(prompt).toContain('What the tutor knows about this learner from Learn')
    expect(prompt).toContain('Prefers romanization (not native script).')
    expect(prompt).toContain('apply to every message and to the arguments of every exercise card')
    expect(prompt.indexOf('Prefers romanization')).toBeLessThan(prompt.indexOf('Learner preferences:'))
  })

  it('has no block without a summary', () => {
    expect(getPracticePrompt(base)).not.toContain('What the tutor knows about this learner from Learn')
    expect(getPracticePrompt({ ...base, learnSummary: null })).not.toContain('What the tutor knows about this learner from Learn')
  })

  it('reads the summary from request params', () => {
    expect(practicePromptFromParams({ ...base, learnSummary: 'Prefers romanization.' })).toContain('Prefers romanization.')
  })
})

describe('practice prompt grading', () => {
  it('has the tutor judge every answer and drops the code-check line', () => {
    const p = getPracticePrompt({ language: 'kannada', languageName: 'Kannada', })
    expect(p).not.toContain('Checked in code')
    expect(p).toContain('You grade every answer yourself')
  })
})

describe('practice prompt learned forms', () => {
  const p = getPracticePrompt({ language: 'kannada', languageName: 'Kannada', })

  it('makes the right answer the form the learner learned and bars unmet forms', () => {
    expect(p).toContain("its right answer is that item's own form as the learner learned it")
    expect(p).toContain('Never present a form the learner has not met as a right answer')
    expect(p).toContain('when a correction needs a form, use the learned one')
  })

  it('tests the real meaning when the stored meaning is imprecise', () => {
    expect(p).toContain('may be imprecise')
    expect(p).toContain("test the form's real meaning rather than the stored gloss")
  })
})
