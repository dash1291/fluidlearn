import { act, renderHook, waitFor } from '@testing-library/react-native';

import { usePractice } from '@/agent/usePractice';
import { jsonResponse, type StreamFixture, streamResponse } from '../../../testing/fakeStream';
import { cardStream } from '../../../testing/wire';

let mockToken: string | null = 't1';
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ getAccessToken: () => mockToken }),
}));

const fetchMock = jest.fn();
const done: StreamFixture = { description: 'done', chunks: ['data: {"type":"done","messages":[]}\n\n'] };
const base = {
  language: 'kannada',
  languageName: 'Kannada',
  sessionId: 's1',
  learnSummary: 'sum',
  material: 'mat',
  initialMessages: [] as unknown[],
  initialProgress: { answered: 0, size: 5 },
};

function route(stream: StreamFixture, progress: unknown = { answered: 1, size: 5 }) {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes('/api/practice/progress') ? jsonResponse(progress) : streamResponse(stream),
  );
}
const messageCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/practice/message'));
const progressCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/practice/progress'));

const sse = (event: unknown) => `data: ${JSON.stringify(event)}\n\n`;
const recordCall = {
  type: 'tool_call',
  toolCallId: 'v1',
  toolName: 'record_practice_result',
  args: { recorded: true, correct: true, cardToolCallId: 'c1', answered: 1, size: 5 },
};
const card = {
  type: 'tool_call',
  toolCallId: 'c1',
  toolName: 'show_fill_blank',
  args: { sentence_template: 'a ___', correct_answer: 'x', answer_meaning: 'y' },
};

beforeEach(() => {
  mockToken = 't1';
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('usePractice', () => {
  it('with empty history posts the start trigger and exactly the session params, with the bearer token', async () => {
    route(done);

    const { result } = await renderHook(() => usePractice(base));
    await waitFor(() => expect(messageCalls()).toHaveLength(1));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    const [url, init] = messageCalls()[0];
    expect(url).toBe('https://fluid.example.com/api/practice/message');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer t1' });
    const { newMessage, ...params } = JSON.parse(init.body);
    expect(newMessage).toBe('__practice_start__');
    expect(params).toEqual({
      language: 'kannada',
      languageName: 'Kannada',
      sessionId: 's1',
      learnSummary: 'sum',
      material: 'mat',
    });
    expect(params).not.toHaveProperty('userPreferences');
  });

  it('sends no start trigger when there is history', async () => {
    route(done);
    const initialMessages = [
      { role: 'user', content: '__practice_start__' },
      { role: 'assistant', content: [{ type: 'text', text: 'Welcome back' }] },
    ];

    const { result } = await renderHook(() => usePractice({ ...base, initialMessages }));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(1));

    expect(messageCalls()).toHaveLength(0);
  });

  it('refetches progress on a tool call and when the turn completes, and keeps the larger value', async () => {
    route({ description: 'card then done', chunks: [sse(card), sse({ type: 'done', messages: [] })] }, { answered: 2, size: 5 });

    const { result } = await renderHook(() => usePractice({ ...base, initialProgress: { answered: 0, size: 5 } }));
    await waitFor(() => expect(result.current.progress).toEqual({ answered: 2, size: 5 }));

    expect(progressCalls().length).toBeGreaterThanOrEqual(2);
    expect(progressCalls()[0][0]).toBe('https://fluid.example.com/api/practice/progress?sessionId=s1');
    expect(progressCalls()[0][1].headers).toMatchObject({ Authorization: 'Bearer t1' });

    route(done, { answered: 1, size: 5 });
    await act(async () => {
      result.current.sendUserMessage('hi');
    });
    await waitFor(() => expect(messageCalls().length).toBe(2));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));
    expect(result.current.progress).toEqual({ answered: 2, size: 5 });
  });

  it('holds the reply to an answer until the record_practice_result card arrives', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/api/practice/progress')
        ? jsonResponse({ answered: 1, size: 5 })
        : streamResponse(cardStream('c1', 'show_fill_blank', card.args)),
    );
    const { result } = await renderHook(() => usePractice(base));
    await waitFor(() => expect(result.current.displayItems).toHaveLength(1));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const encoder = new TextEncoder();
    fetchMock.mockImplementation(async (url: string) =>
      url.includes('/api/practice/progress')
        ? jsonResponse({ answered: 1, size: 5 })
        : {
            ok: true,
            status: 200,
            body: new ReadableStream<Uint8Array>({
              start(c) {
                controller = c;
              },
            }),
          },
    );
    const push = (text: string) => controller.enqueue(encoder.encode(text));

    await act(async () => {
      result.current.submitExerciseResult('c1', { answer: 'x', toolCallId: 'c1' });
    });
    await waitFor(() => expect(controller).toBeDefined());
    await act(async () => {
      push(sse({ type: 'text_delta', delta: 'Nice, that is right.' }));
    });
    expect(result.current.displayItems.some((i) => i.kind === 'assistant_text')).toBe(false);

    await act(async () => {
      push(sse(recordCall));
    });
    await waitFor(() => expect(result.current.displayItems.some((i) => i.kind === 'assistant_text')).toBe(true));
    expect(result.current.displayItems.map((i) => (i.kind === 'exercise' ? i.toolName : i.kind))).toEqual([
      'show_fill_blank',
      'assistant_text',
      'record_practice_result',
    ]);
    await act(async () => {
      push(sse({ type: 'done', messages: [] }));
      controller.close();
    });
  });

  it('calls onTurnComplete next to the progress refresh when a turn finishes', async () => {
    route(done);
    const onTurnComplete = jest.fn();

    await renderHook(() => usePractice({ ...base, onTurnComplete }));

    await waitFor(() => expect(onTurnComplete).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(progressCalls().length).toBeGreaterThan(0));
  });
});
