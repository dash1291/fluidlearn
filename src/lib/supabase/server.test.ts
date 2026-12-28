import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { headerValues, cookieStore, createServerClient } = vi.hoisted(() => ({
  headerValues: new Map<string, string>(),
  cookieStore: { getAll: vi.fn(() => [{ name: 'sb-x-auth-token', value: 'cookie' }]), set: vi.fn() },
  createServerClient: vi.fn(() => ({ kind: 'cookie-client' })),
}))

vi.mock('next/headers', () => ({
  headers: async () => ({ get: (name: string) => headerValues.get(name.toLowerCase()) ?? null }),
  cookies: async () => cookieStore,
}))
vi.mock('@supabase/ssr', () => ({ createServerClient }))

import { createClient } from './server'

const URL_BASE = 'https://proj.supabase.co'
const fetchMock = vi.fn()

function sentHeaders(call: number) {
  return new Headers((fetchMock.mock.calls[call][1] as RequestInit).headers)
}

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }),
  )
}

describe('createClient', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = URL_BASE
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'pub-key'
    headerValues.clear()
    createServerClient.mockClear()
    cookieStore.set.mockClear()
    cookieStore.getAll.mockClear()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('builds the cookie client when there is no Authorization header', async () => {
    const client = await createClient()
    expect(client).toEqual({ kind: 'cookie-client' })
    expect(createServerClient).toHaveBeenCalledOnce()
    const [url, key, options] = createServerClient.mock.calls[0] as unknown as [string, string, any]
    expect(url).toBe(URL_BASE)
    expect(key).toBe('pub-key')
    expect(options.cookies.getAll()).toEqual(cookieStore.getAll())
  })

  it('getUser() with no argument asks Supabase for the bearer token user', async () => {
    headerValues.set('authorization', 'Bearer t1')
    respond(200, { id: 'u1', aud: 'authenticated', email: 'a@example.com' })
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    expect(error).toBeNull()
    expect(data.user?.id).toBe('u1')
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${URL_BASE}/auth/v1/user`)
    expect(sentHeaders(0).get('authorization')).toBe('Bearer t1')
    expect(createServerClient).not.toHaveBeenCalled()
  })

  it('database calls carry the bearer token and the publishable key', async () => {
    headerValues.set('authorization', 'Bearer t1')
    respond(200, [])
    const supabase = await createClient()
    await supabase.from('conversation_history').select()
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(String(fetchMock.mock.calls[0][0])).toContain('/rest/v1/conversation_history')
    expect(sentHeaders(0).get('authorization')).toBe('Bearer t1')
    expect(sentHeaders(0).get('apikey')).toBe('pub-key')
  })

  it('resolves no user, without throwing, when Supabase answers 401', async () => {
    headerValues.set('authorization', 'Bearer bad')
    respond(401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' })
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()
    expect(data.user).toBeNull()
    expect(error).not.toBeNull()
  })

  it.each(['Basic x', 'Bearer', 'Bearer   ', ''])('takes the cookie path for %j', async (value) => {
    headerValues.set('authorization', value)
    await createClient()
    expect(createServerClient).toHaveBeenCalledOnce()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('matches the header name and scheme case-insensitively', async () => {
    headerValues.set('authorization', 'bearer t1')
    respond(200, { id: 'u1', aud: 'authenticated' })
    const supabase = await createClient()
    await supabase.auth.getUser()
    expect(createServerClient).not.toHaveBeenCalled()
    expect(sentHeaders(0).get('authorization')).toBe('Bearer t1')
  })

  it('prefers the bearer token over cookies and writes no cookie', async () => {
    headerValues.set('authorization', 'Bearer t1')
    respond(200, { id: 'u1', aud: 'authenticated' })
    const supabase = await createClient()
    await supabase.auth.getUser()
    expect(createServerClient).not.toHaveBeenCalled()
    expect(cookieStore.getAll).not.toHaveBeenCalled()
    expect(cookieStore.set).not.toHaveBeenCalled()
  })
})
