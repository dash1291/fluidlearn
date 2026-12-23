// @vitest-environment happy-dom
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StudyTimer } from './StudyTimer'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const START = 1_000_000
const INITIAL_TOTAL = 57

let container: HTMLDivElement
let root: Root
let hidden = false

const tickAt = async (msAfterMount: number) => {
  vi.spyOn(Date, 'now').mockReturnValue(START + msAfterMount)
  await act(async () => {
    vi.advanceTimersByTime(1000)
  })
}

const session = () => container.querySelector('.study-timer-session')!.textContent
const total = () => container.querySelector('.study-timer-total')!.textContent

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  vi.spyOn(Date, 'now').mockReturnValue(START)
  hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => {
    root.render(createElement(StudyTimer, { initialTotalSeconds: INITIAL_TOTAL }))
  })
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('StudyTimer', () => {
  it('on-time ticks count every second', async () => {
    await tickAt(1000)
    await tickAt(2000)
    await tickAt(3000)
    expect(session()).toBe('This session 0:03')
    expect(total()).toBe('Total 1m')
  })

  it('a delayed tick does not lose the remainder of the second', async () => {
    await tickAt(1400)
    await tickAt(2000)
    await tickAt(3000)
    expect(session()).toBe('This session 0:03')
    expect(total()).toBe('Total 1m')
  })

  it('a hidden tab adds nothing, then the whole elapsed period on return', async () => {
    hidden = true
    await tickAt(1000)
    await tickAt(2000)
    await tickAt(3000)
    expect(session()).toBe('This session 0:00')
    expect(total()).toBe('Total 0m')
    hidden = false
    await tickAt(5000)
    expect(session()).toBe('This session 0:05')
    expect(total()).toBe('Total 1m')
  })
})
