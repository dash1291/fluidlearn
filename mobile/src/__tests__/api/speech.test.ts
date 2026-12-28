import { transcribe } from '@/api/speech';

const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockFetch(...args) }));
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    name: string;
    constructor(uri: string) {
      this.uri = uri;
      this.name = uri.split('/').pop() ?? '';
    }
  },
}));

afterEach(() => jest.restoreAllMocks());

const URI = 'file:///cache/recording-1.m4a';

function reply(body: unknown, ok = true) {
  mockFetch.mockResolvedValue({ ok, json: async () => body });
}

let appended: [string, unknown][] = [];

beforeEach(() => {
  appended = [];
  jest.spyOn(FormData.prototype, 'append').mockImplementation((field: string, value: unknown) => {
    appended.push([field, value]);
  });
  mockFetch.mockReset();
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
});

const run = () => transcribe(URI, 'kn', () => 't1');

describe('transcribe', () => {
  it('posts multipart audio and language to the stt route with the bearer header', async () => {
    reply({ text: 'neeru' });
    await run();
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/agent/stt');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Authorization: 'Bearer t1' });
    const audio = appended.find(([field]) => field === 'audio')?.[1] as { name: string; uri: string };
    expect(audio.name).toMatch(/\.m4a$/);
    expect(audio.uri).toBe(URI);
    expect(appended.find(([field]) => field === 'language')?.[1]).toBe('kn');
  });

  it.each([
    [{ text: '  neeru ' }, 'neeru'],
    [{ generated_text: ' water ' }, 'water'],
    [[{ generated_text: ' jala ' }], 'jala'],
  ])('reads the spoken text from %j', async (body, spoken) => {
    reply(body);
    expect(await run()).toEqual({ spoken });
  });

  it('reports a slow service when the response is not ok', async () => {
    reply({ error: 'x' }, false);
    expect(await run()).toEqual({ error: 'Speech recognition is slow or down right now — try again.' });
  });

  it('reports a slow service when the body is not json', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => { throw new Error('bad'); } });
    expect(await run()).toEqual({ error: 'Speech recognition is slow or down right now — try again.' });
  });

  it('reports nothing heard for empty text', async () => {
    reply({ text: '   ' });
    expect(await run()).toEqual({ error: "We couldn't hear you — try again." });
  });

  it('reports a general error when the request throws', async () => {
    mockFetch.mockRejectedValue(new Error('offline'));
    expect(await run()).toEqual({ error: 'Something went wrong — try again.' });
  });
});
