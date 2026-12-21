// @vitest-environment happy-dom
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LearnNudge } from './LearnNudge'
import { loadPracticeNudge } from '@/lang-app/practice/nudge'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

const render = async (nudge: 'practise' | 'learn' | null, fromPractice = false) => {
  await act(async () => {
    root.render(createElement(LearnNudge, { nudge, language: 'kannada', fromPractice }))
  })
  return container.innerHTML
}

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const yesterday = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

beforeEach(() => {
  localStorage.clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('LearnNudge', () => {
  it('practise: the refresh line with a link to practice', async () => {
    const html = await render('practise')
    expect(html).toContain('You\'ve got some practice to do')
    expect(html).toContain('href="/learn/kannada/practice"')
    expect(html).toContain('Practise now')
    expect(html).toContain('class="learn-nudge"')
    expect(html).toMatch(/<a [^>]*class="btn-primary"/)
    expect(container.querySelector('a')?.textContent).toBe('Practise now')
  })

  it('learn: the carry-on line and no link', async () => {
    const html = await render('learn')
    expect(html).toContain('You\'ve got these down. Ready for something new?')
    expect(html).toContain('class="learn-nudge"')
    expect(html).not.toContain('<a')
  })

  it('renders nothing for no verdict or when opened from the practice handoff', async () => {
    expect(await render(null)).toBe('')
    expect(await render('practise', true)).toBe('')
  })

  it('a failed load gives no line instead of an error', async () => {
    const nudge = await loadPracticeNudge([], async () => { throw new Error('db down') }, 0)
    expect(nudge).toBeNull()
  })

  it('both verdicts have a Dismiss button', async () => {
    await render('practise')
    expect(container.querySelector('button.btn-secondary')?.textContent).toBe('Dismiss')
    await render('learn')
    expect(container.querySelector('button.btn-secondary')?.textContent).toBe('Dismiss')
  })

  it('clicking Dismiss hides the bar and stores today under the language and verdict key', async () => {
    await render('practise')
    await act(async () => {
      container.querySelector('button')!.click()
    })
    expect(container.innerHTML).toBe('')
    expect(localStorage.getItem('learn-nudge-dismissed:kannada:practise')).toBe(today())
  })

  it('a bar dismissed today for that verdict stays hidden', async () => {
    localStorage.setItem('learn-nudge-dismissed:kannada:practise', today())
    expect(await render('practise')).toBe('')
  })

  it('a dismissal stored with yesterday\'s date does not hide it', async () => {
    localStorage.setItem('learn-nudge-dismissed:kannada:practise', yesterday())
    expect(await render('practise')).toContain('learn-nudge')
  })

  it('a dismissal of the other verdict does not hide it', async () => {
    localStorage.setItem('learn-nudge-dismissed:kannada:learn', today())
    expect(await render('practise')).toContain('learn-nudge')
  })
})
