import { beforeEach, describe, expect, it, vi } from 'vitest'

const getUser = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser } }),
}))

import { POST } from './route'

describe('POST /api/agent/stt', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    getUser.mockReset()
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it('answers 401 when signed out, without reading the body or calling Groq', async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const formData = vi.fn()
    const res = await POST({ formData } as unknown as Request)
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'Not signed in' })
    expect(formData).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns the transcription when signed in', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: 'namaste' }), { status: 200 }))
    const form = new FormData()
    form.append('audio', new Blob(['x'], { type: 'audio/webm' }))
    form.append('language', 'kn')
    const res = await POST({ formData: async () => form } as unknown as Request)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/json')
    expect(await res.json()).toEqual({ text: 'namaste' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  describe('Groq upload filename', () => {
    async function forwardedName(audio: Blob): Promise<string> {
      getUser.mockResolvedValue({ data: { user: { id: 'u1' } } })
      fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: 'x' }), { status: 200 }))
      const form = new FormData()
      form.append('audio', audio)
      await POST({ formData: async () => form } as unknown as Request)
      const body = fetchMock.mock.calls[0][1].body as FormData
      return (body.get('file') as File).name
    }

    it('keeps the name of a named upload', async () => {
      const file = new File(['x'], 'recording.m4a', { type: 'audio/mp4' })
      expect(await forwardedName(file)).toBe('recording.m4a')
    })

    it('names a nameless audio/mp4 blob audio.m4a', async () => {
      expect(await forwardedName(new Blob(['x'], { type: 'audio/mp4' }))).toBe('audio.m4a')
    })

    it('ignores type parameters when choosing the name', async () => {
      expect(await forwardedName(new Blob(['x'], { type: 'audio/mp4;codecs=mp4a.40.2' }))).toBe('audio.m4a')
    })

    it('names a nameless audio/webm blob audio.webm', async () => {
      expect(await forwardedName(new Blob(['x'], { type: 'audio/webm' }))).toBe('audio.webm')
    })

    it('keeps audio.webm for an unknown type', async () => {
      expect(await forwardedName(new Blob(['x'], { type: 'application/octet-stream' }))).toBe('audio.webm')
    })
  })
})
