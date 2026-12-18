import { describe, expect, it } from 'vitest'
import { lessonExampleWords } from './lessonExamples'

describe('lessonExampleWords', () => {
  it('maps each example to a word and its translation', () => {
    expect(
      lessonExampleWords({ title: 't', examples: [{ native: 'vanakkam', translation: 'hello' }] }),
    ).toEqual([{ word: 'vanakkam', translation: 'hello' }])
  })

  it('skips malformed and blank examples and tolerates a lesson with none', () => {
    expect(
      lessonExampleWords({ examples: [{ native: ' ', translation: 'x' }, { native: 'a' }, null, { native: 'b', translation: 'c' }] }),
    ).toEqual([{ word: 'b', translation: 'c' }])
    expect(lessonExampleWords({ title: 't' })).toEqual([])
  })
})
