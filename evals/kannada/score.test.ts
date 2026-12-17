import { describe, expect, it } from 'vitest'
import { scoreAnswer } from './score'

describe('scoreAnswer', () => {
  it('accepts the exact stored form', () => {
    expect(scoreAnswer('ಬರ್ತೀನಿ', ['ಬರ್ತೀನಿ'])).toBe(true)
  })

  it('accepts any of several stored forms', () => {
    expect(scoreAnswer('ಬರ್ತೀಯ', ['ಬರ್ತೀ', 'ಬರ್ತೀಯ'])).toBe(true)
  })

  it('ignores spaces and trailing punctuation', () => {
    expect(scoreAnswer('ತಾವು ಬನ್ರಿ.', ['ತಾವು ಬನ್ರಿ'])).toBe(true)
  })

  it('treats -e and -enu as the same answer', () => {
    expect(scoreAnswer('ಬಂದೆನು', ['ಬಂದೆ'])).toBe(true)
    expect(scoreAnswer('ಹೋದೆ', ['ಹೋದೆನು'])).toBe(true)
  })

  it('treats -a and -anu as the same answer', () => {
    expect(scoreAnswer('ಮಾಡಿದ', ['ಮಾಡಿದನು'])).toBe(true)
    expect(scoreAnswer('ಮಾಡಿದನು', ['ಮಾಡಿದ'])).toBe(true)
  })

  it('does not let -e/-enu equivalence accept another cell\'s form', () => {
    expect(scoreAnswer('ಹೋಗೆನು', ['ಹೋಗೆ'], ['ಹೋಗೆನು'])).toBe(false)
    expect(scoreAnswer('ಹೋಗೆ', ['ಹೋಗೆನು'], ['ಹೋಗೆ'])).toBe(false)
  })

  it('still accepts bande for bandenu when no other cell has that form', () => {
    expect(scoreAnswer('ಬಂದೆ', ['ಬಂದೆನು'], ['ಬಂದೆಯ'])).toBe(true)
  })

  it('does not collapse the verb ending -nnu', () => {
    expect(scoreAnswer('ತಿನ್ನ', ['ತಿನ್ನು'])).toBe(false)
  })

  it('rejects a different form', () => {
    expect(scoreAnswer('ಬಂದಳು', ['ಬಂದನು'])).toBe(false)
  })

  it('rejects an empty answer', () => {
    expect(scoreAnswer('', ['ಬಂದೆ'])).toBe(false)
  })
})
