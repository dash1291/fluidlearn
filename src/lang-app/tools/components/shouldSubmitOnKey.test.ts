import { describe, expect, it } from 'vitest'
import { shouldSubmitOnKey } from './shouldSubmitOnKey'

const key = (k: string, opts: { isComposing?: boolean; keyCode?: number } = {}) => ({
  key: k,
  keyCode: opts.keyCode ?? 13,
  nativeEvent: { isComposing: opts.isComposing ?? false },
})

describe('shouldSubmitOnKey', () => {
  it('submits on Enter when not composing', () => {
    expect(shouldSubmitOnKey(key('Enter'))).toBe(true)
  })
  it('does not submit on Enter while composing', () => {
    expect(shouldSubmitOnKey(key('Enter', { isComposing: true }))).toBe(false)
  })
  it('does not submit on keyCode 229', () => {
    expect(shouldSubmitOnKey(key('Enter', { keyCode: 229 }))).toBe(false)
  })
  it('does not submit on another key', () => {
    expect(shouldSubmitOnKey(key('a'))).toBe(false)
  })
})
