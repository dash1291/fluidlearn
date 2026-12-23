import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SUPPORTED_LANGUAGES } from '@/lang-app/config'

const getUser = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}))

vi.mock('./components/UserMenu', () => ({ UserMenu: () => null }))

import Home from './page'
import { LandingPage } from './LandingPage'

async function renderHome(user: { email: string } | null) {
  getUser.mockResolvedValue({ data: { user } })
  return renderToStaticMarkup(await Home())
}

describe('home page', () => {
  beforeEach(() => getUser.mockReset())

  it('shows the landing page to a signed-out visitor', async () => {
    const html = await renderHome(null)
    expect(html).toContain('A language tutor for any level and any goal')
    expect(html).toContain('href="/login"')
    expect(html).not.toContain('Learn a language with your AI tutor')
  })

  it('shows the language picker to a signed-in visitor', async () => {
    const html = await renderHome({ email: 'a@example.com' })
    expect(html).toContain('Learn a language with your AI tutor')
    expect(html).not.toContain('A language tutor for any level and any goal')
  })
})

describe('landing page languages section', () => {
  it('links every supported language to its learn page', () => {
    const html = renderToStaticMarkup(LandingPage())
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(html).toContain(`href="/learn/${lang.code}"`)
      expect(html).toContain(lang.nativeName)
    }
  })
})
