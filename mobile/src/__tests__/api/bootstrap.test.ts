import { BootstrapError, fetchLearnBootstrap } from '@/api/bootstrap';
import { jsonResponse } from '../../../testing/fakeStream';

const fetchMock = jest.fn();
const bootstrap = {
  language: 'kannada',
  languageName: 'Kannada',
  initialMessages: [],
  initialMemory: null,
  initialExtractItems: [],
  practiceHandoff: null,
  practiceNudge: null,
  initialTotalSeconds: 0,
};

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('fetchLearnBootstrap', () => {
  it('GETs the bootstrap URL with the bearer header and returns the parsed shape', async () => {
    fetchMock.mockResolvedValue(jsonResponse(bootstrap));

    const result = await fetchLearnBootstrap('kannada', () => 'tok');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/learn/bootstrap?language=kannada');
    expect(init.method).toBe('GET');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
    expect(result).toEqual(bootstrap);
  });

  it('adds the practiceSession query param when given', async () => {
    fetchMock.mockResolvedValue(jsonResponse(bootstrap));

    await fetchLearnBootstrap('kannada', () => 'tok', 'p 1');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://fluid.example.com/api/learn/bootstrap?language=kannada&practiceSession=p%201',
    );
  });

  it('throws an unauthorized error on 401', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Not signed in' }, 401));

    await expect(fetchLearnBootstrap('kannada', () => 'tok')).rejects.toMatchObject({
      name: 'BootstrapError',
      kind: 'unauthorized',
    });
  });

  it('throws a retryable error on 500', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Could not load Learn' }, 500));

    const error = await fetchLearnBootstrap('kannada', () => 'tok').catch((e) => e);

    expect(error).toBeInstanceOf(BootstrapError);
    expect(error).toMatchObject({ kind: 'failed', status: 500 });
  });

  it('throws a retryable error when the network fails', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    await expect(fetchLearnBootstrap('kannada', () => 'tok')).rejects.toMatchObject({ kind: 'failed' });
  });
});
