import { fetchMemory, postExtractTaught, postWordMeanings } from '@/api/memory';
import { postStudyTime } from '@/api/time';

const mockFetch = jest.fn();
beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

describe('postWordMeanings', () => {
  it('posts languageName, at most 100 words and the language', async () => {
    mockFetch.mockResolvedValue({ ok: true });
    const words = Array.from({ length: 120 }, (_, i) => `w${i}`);
    expect(await postWordMeanings('kannada', 'Kannada', words, () => 'tok')).toBe(true);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.test/api/agent/word-meanings');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok' });
    const body = JSON.parse(init.body);
    expect(body.language).toBe('kannada');
    expect(body.languageName).toBe('Kannada');
    expect(body.words).toHaveLength(100);
  });

  it('is false on failure', async () => {
    mockFetch.mockRejectedValue(new Error('x'));
    expect(await postWordMeanings('kannada', 'Kannada', ['a'], () => null)).toBe(false);
  });
});

describe('postStudyTime', () => {
  it('posts language and seconds and answers total_seconds', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true, total_seconds: 99 }) });
    expect(await postStudyTime('kannada', 42, () => 'tok')).toBe(99);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.test/api/agent/track-time');
    expect(JSON.parse(init.body)).toEqual({ language: 'kannada', seconds: 42 });
    expect(init.headers.Authorization).toBe('Bearer tok');
  });

  it('answers null on a failed post or a body without a total', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false }).mockResolvedValueOnce({ ok: true, json: async () => ({}) }).mockRejectedValueOnce(new Error('x'));
    expect(await postStudyTime('kannada', 1, () => 't')).toBeNull();
    expect(await postStudyTime('kannada', 1, () => 't')).toBeNull();
    expect(await postStudyTime('kannada', 1, () => 't')).toBeNull();
  });
});

describe('postExtractTaught', () => {
  it('posts the language with the bearer header and answers the items', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ items: [{ kind: 'word', text: 'a', meaning: 'b' }] }) });
    expect(await postExtractTaught('kannada', () => 'tok')).toEqual([{ kind: 'word', text: 'a', meaning: 'b' }]);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://api.test/api/agent/extract-taught');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer tok' });
    expect(JSON.parse(init.body)).toEqual({ language: 'kannada' });
  });

  it('logs and answers no items on a failed status, a thrown error or a body without items', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 }).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ ok: true, json: async () => ({}) });
    for (let i = 0; i < 3; i++) expect(await postExtractTaught('kannada', () => 't')).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('fetchMemory', () => {
  it('answers null for a null body', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => null });
    expect(await fetchMemory('kannada', () => 't')).toBeNull();
  });
});
