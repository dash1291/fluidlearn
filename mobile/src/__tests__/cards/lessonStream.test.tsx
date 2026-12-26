import { render, renderHook, screen, waitFor } from '@testing-library/react-native';

import { useLesson } from '@/agent/useLesson';
import { MessageList } from '@/screens/learn/MessageList';
import { streamResponse } from '../../../testing/fakeStream';
import lessonThenFillBlank from '../../../testing/streams/lesson-then-fill-blank.json';

jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ getAccessToken: () => 't1' }),
}));

const fetchMock = jest.fn();

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => streamResponse(lessonThenFillBlank));
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('a streamed lesson then fill-blank', () => {
  it('draws the lesson as a card and the fill-blank as its card', async () => {
    const { result } = await renderHook(() =>
      useLesson({ language: 'kannada', languageName: 'Kannada', initialMessages: [] }),
    );
    await waitFor(() => expect(result.current.displayItems.filter((i) => i.kind === 'exercise')).toHaveLength(2));
    await waitFor(() => expect(result.current.isStreaming).toBe(false));

    await render(<MessageList items={result.current.displayItems} isStreaming={false} />);

    expect(screen.getByText('Greetings')).toBeTruthy();
    expect(screen.getByText('Say namaskara to greet.')).toBeTruthy();
    expect(screen.getByText('Fill in the Blank')).toBeTruthy();
    expect(screen.getByText('means hello')).toBeTruthy();
    expect(screen.getByTestId('blank-input')).toBeTruthy();
  });
});
