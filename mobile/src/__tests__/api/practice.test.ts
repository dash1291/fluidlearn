import { BootstrapError } from '@/api/bootstrap';
import { abandonPractice, getPracticeProgress, startPracticeSession } from '@/api/practice';
import { jsonResponse } from '../../../testing/fakeStream';

const fetchMock = jest.fn();
const bootstrap = {
  sessionId: 's1',
  language: 'kannada',
  languageName: 'Kannada',
  initialSize: 5,
  initialMessages: [],
  initialAnswered: 0,
  initialMemory: null,
  learnSummary: null,
  material: 'm',
  initialTotalSeconds: 0,
};

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('startPracticeSession', () => {
  it('POSTs the language with the bearer header and returns the bootstrap', async () => {
    fetchMock.mockResolvedValue(jsonResponse(bootstrap));

    const result = await startPracticeSession('kannada', () => 'tok');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/practice/session');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({ language: 'kannada' });
    expect(result).toEqual(bootstrap);
  });

  it('returns the empty answer as is', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ empty: true, initialTotalSeconds: 40 }));
    expect(await startPracticeSession('kannada', () => 'tok')).toEqual({ empty: true, initialTotalSeconds: 40 });
  });

  it('throws unauthorized on 401 and failed on other statuses and network errors', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    await expect(startPracticeSession('kannada', () => 't')).rejects.toMatchObject({ kind: 'unauthorized', status: 401 });
    fetchMock.mockResolvedValue(jsonResponse({}, 500));
    await expect(startPracticeSession('kannada', () => 't')).rejects.toMatchObject({ kind: 'failed', status: 500 });
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(startPracticeSession('kannada', () => 't')).rejects.toBeInstanceOf(BootstrapError);
  });
});

describe('getPracticeProgress', () => {
  it('GETs the progress route with the bearer header', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ answered: 2, size: 5 }));

    expect(await getPracticeProgress('s 1', () => 'tok')).toEqual({ answered: 2, size: 5 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/practice/progress?sessionId=s%201');
    expect(init.method).toBe('GET');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
  });

  it('returns null when the call fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 404));
    expect(await getPracticeProgress('s1', () => 't')).toBeNull();
    fetchMock.mockRejectedValue(new Error('offline'));
    expect(await getPracticeProgress('s1', () => 't')).toBeNull();
  });
});

describe('abandonPractice', () => {
  it('POSTs the session id with the bearer header', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    expect(await abandonPractice('s1', () => 'tok')).toBe('abandoned');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/practice/abandon');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body)).toEqual({ sessionId: 's1' });
  });

  it('treats 409 as finished and throws on 404 and other failures', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 409));
    expect(await abandonPractice('s1', () => 't')).toBe('finished');
    fetchMock.mockResolvedValue(jsonResponse({}, 404));
    await expect(abandonPractice('s1', () => 't')).rejects.toMatchObject({ kind: 'failed', status: 404 });
    fetchMock.mockResolvedValue(jsonResponse({}, 401));
    await expect(abandonPractice('s1', () => 't')).rejects.toMatchObject({ kind: 'unauthorized' });
  });
});
