import { describe, expect, it } from 'vitest'
import { formatSessionTime, formatStudyTime } from './formatStudyTime'

describe('formatStudyTime', () => {
  it('shows minutes under an hour', () => {
    expect(formatStudyTime(0)).toBe('0m')
    expect(formatStudyTime(59)).toBe('0m')
    expect(formatStudyTime(12 * 60 + 30)).toBe('12m')
  })

  it('shows hours and minutes from one hour', () => {
    expect(formatStudyTime(3600)).toBe('1h 0m')
    expect(formatStudyTime(3 * 3600 + 41 * 60)).toBe('3h 41m')
  })
})

describe('formatSessionTime', () => {
  it('shows minutes and seconds under an hour', () => {
    expect(formatSessionTime(0)).toBe('0:00')
    expect(formatSessionTime(7)).toBe('0:07')
    expect(formatSessionTime(59)).toBe('0:59')
    expect(formatSessionTime(60)).toBe('1:00')
    expect(formatSessionTime(2 * 60 + 14)).toBe('2:14')
  })

  it('shows hours from one hour', () => {
    expect(formatSessionTime(3600 + 2 * 60 + 5)).toBe('1:02:05')
  })
})
