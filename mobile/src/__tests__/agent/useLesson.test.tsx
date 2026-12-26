import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useLesson } from '@/agent/useLesson';

let mockToken: string | null = 't1';
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ getAccessToken: () => mockToken }),
}));

function streamResponse(events: Record<string, unknown>[]) {
  const encoder = new TextEncoder();
  const chunks = events.map((e) => encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
  let i = 0;
  return {
    ok: true,
    status: 200,
    body: {
      getReader: () => ({
        read: async () =>
          i < chunks.length ? { done: false, value: chunks[i++] } : { done: true, value: undefined },
      }),
    },
  };
}

const fetchMock = jest.fn();

beforeEach(() => {
  mockToken = 't1';
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('useLesson', () => {
  it('sends the language it is given', async () => {
    fetchMock.mockResolvedValue(streamResponse([{ type: 'done', messages: [] }]));

    await renderHook(() => useLesson({ code: 'hindi', name: 'Hindi' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      language: 'hindi',
      languageName: 'Hindi',
    });
  });

  it('posts the start trigger with the bearer token and the lesson params on mount', async () => {
    fetchMock.mockResolvedValue(streamResponse([{ type: 'done', messages: [] }]));

    const { result } = await renderHook(() => useLesson({ code: 'kannada', name: 'Kannada' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://fluid.example.com/api/agent/message');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer t1',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(init.body)).toMatchObject({
      newMessage: '__lesson_start__',
      language: 'kannada',
      languageName: 'Kannada',
      memoryContext: '',
      plan: null,
    });
  });

  it('joins text deltas into one assistant_text item and stops streaming on done', async () => {
    fetchMock.mockResolvedValue(
      streamResponse([
        { type: 'text_delta', delta: 'Hello ' },
        { type: 'text_delta', delta: 'there' },
        { type: 'done', messages: [] },
      ]),
    );

    const { result } = await renderHook(() => useLesson({ code: 'kannada', name: 'Kannada' }));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(1));

    expect(result.current.displayItems[0]).toMatchObject({
      kind: 'assistant_text',
      text: 'Hello there',
      isStreaming: false,
    });
  });

  it('turns tool_call then paused into an exercise item with the tool name', async () => {
    fetchMock.mockResolvedValue(
      streamResponse([
        {
          type: 'tool_call',
          toolCallId: 'c1',
          toolName: 'show_multiple_choice',
          args: { question: 'q' },
        },
        { type: 'paused', messages: [] },
      ]),
    );

    const { result } = await renderHook(() => useLesson({ code: 'kannada', name: 'Kannada' }));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    expect(result.current.displayItems).toHaveLength(1);
    expect(result.current.displayItems[0]).toMatchObject({
      kind: 'exercise',
      toolName: 'show_multiple_choice',
    });
  });

  it('reads the token again on each send', async () => {
    fetchMock.mockImplementation(async () => streamResponse([{ type: 'done', messages: [] }]));

    const { result } = await renderHook(() => useLesson({ code: 'kannada', name: 'Kannada' }));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    mockToken = 't2';
    await act(async () => {
      result.current.sendUserMessage('hi');
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(fetchMock.mock.calls[1][1].headers).toMatchObject({ Authorization: 'Bearer t2' });
  });

  it('shows an error event as an error item', async () => {
    fetchMock.mockResolvedValue(streamResponse([{ type: 'error', message: 'boom' }]));

    const { result } = await renderHook(() => useLesson({ code: 'kannada', name: 'Kannada' }));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(1));

    expect(result.current.displayItems[0]).toMatchObject({ kind: 'error', details: 'boom' });
  });
});
