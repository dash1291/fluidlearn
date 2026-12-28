import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useLesson } from '@/agent/useLesson';
import { type StreamFixture, streamResponse } from '../../../testing/fakeStream';
import errorStream from '../../../testing/streams/error.json';
import markdownStream from '../../../testing/streams/markdown.json';
import plainText from '../../../testing/streams/plain-text.json';
import toolCallPaused from '../../../testing/streams/tool-call-paused.json';

let mockToken: string | null = 't1';
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ getAccessToken: () => mockToken }),
}));

const fetchMock = jest.fn();
const empty: StreamFixture = { description: 'done', chunks: ['data: {"type":"done","messages":[]}\n\n'] };
const kannada = { language: 'kannada', languageName: 'Kannada', initialMessages: [] as unknown[] };
const respond = (f: StreamFixture) => fetchMock.mockImplementation(async () => streamResponse(f));

beforeEach(() => {
  mockToken = 't1';
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('useLesson', () => {
  it('with empty history posts the start trigger with the bearer token and exactly the language params', async () => {
    respond(empty);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/agent/message');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer t1', 'Content-Type': 'application/json' });
    const body = JSON.parse(init.body);
    expect(body.newMessage).toBe('__lesson_start__');
    const { newMessage: _n, ...params } = body;
    expect(params).toEqual({ language: 'kannada', languageName: 'Kannada' });
  });

  it('with history sends no start trigger and shows the history items without the start marker', async () => {
    respond(empty);
    const initialMessages = [
      { role: 'user', content: '__lesson_start__' },
      { role: 'assistant', content: [{ type: 'text', text: 'Welcome back' }] },
      { role: 'user', content: 'ok' },
    ];

    const { result } = await renderHook(() => useLesson({ ...kannada, initialMessages }));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(2));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.displayItems).toMatchObject([
      { kind: 'assistant_text', text: 'Welcome back' },
      { kind: 'user_message', text: 'ok' },
    ]);
  });

  it('joins the three text deltas of the plain-text stream and stops streaming on done', async () => {
    respond(plainText);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current.displayItems).toHaveLength(1);
    expect(result.current.displayItems[0]).toMatchObject({
      kind: 'assistant_text',
      text: 'Hello and welcome back.',
      isStreaming: false,
    });
  });

  it('turns the tool-call stream into text then an exercise item with the tool name', async () => {
    respond(toolCallPaused);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current.displayItems).toMatchObject([
      { kind: 'assistant_text', text: 'Try this one.' },
      { kind: 'exercise', toolName: 'show_multiple_choice', submitted: false },
    ]);
  });

  it('shows the error stream as an error item', async () => {
    respond(errorStream);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(1));

    expect(result.current.displayItems[0]).toMatchObject({ kind: 'error', details: 'Model unavailable' });
  });

  it('keeps the markdown stream text intact', async () => {
    respond(markdownStream);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    const item = result.current.displayItems[0];
    expect(item.kind === 'assistant_text' && item.text).toBe(
      'Here is **bold** and `code` text.\n\n- first item\n- second item\n\n| Word | Meaning |\n| --- | --- |\n| neeru | water |\n| mane | house |\n',
    );
  });

  it('reads the token again on each send', async () => {
    respond(empty);

    const { result } = await renderHook(() => useLesson(kannada));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    mockToken = 't2';
    await act(async () => {
      result.current.sendUserMessage('hi');
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(fetchMock.mock.calls[1][1].headers).toMatchObject({ Authorization: 'Bearer t2' });
  });

  it('calls onTurnComplete when the start turn finishes', async () => {
    respond(plainText);
    const onTurnComplete = jest.fn();

    await renderHook(() => useLesson({ ...kannada, onTurnComplete }));

    await waitFor(() => expect(onTurnComplete).toHaveBeenCalledTimes(1));
  });
});
