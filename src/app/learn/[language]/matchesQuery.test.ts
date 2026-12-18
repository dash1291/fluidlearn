import { describe, expect, it } from 'vitest'
import { matchesQuery } from './matchesQuery'

describe('matchesQuery', () => {
  it('matches on the target-script word', () => {
    expect(matchesQuery(['வணக்கம்', 'vanakkam', 'hello'], 'வண')).toBe(true)
  })

  it('matches on the meaning', () => {
    expect(matchesQuery(['ನೀರು', 'neeru', 'water'], 'wat')).toBe(true)
  })

  it('ignores case on Latin text', () => {
    expect(matchesQuery(['ನೀರು', 'neeru', 'Water'], 'WATER')).toBe(true)
  })

  it('matches NFC-normalised Tamil input against decomposed text', () => {
    const decomposed = 'கொ'.normalize('NFD')
    expect(matchesQuery([decomposed], 'கொ'.normalize('NFC'))).toBe(true)
  })

  it('trims the query', () => {
    expect(matchesQuery(['water'], '  water ')).toBe(true)
  })

  it('matches everything for an empty query', () => {
    expect(matchesQuery(['water'], '')).toBe(true)
    expect(matchesQuery(['water'], '   ')).toBe(true)
  })

  it('skips missing fields', () => {
    expect(matchesQuery([null, undefined, 'water'], 'water')).toBe(true)
  })

  it('returns false when nothing matches', () => {
    expect(matchesQuery(['ನೀರು', 'neeru', 'water'], 'xyz')).toBe(false)
  })
})
