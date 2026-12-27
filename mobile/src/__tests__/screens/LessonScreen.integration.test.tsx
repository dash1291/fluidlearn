import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { View as MockView } from 'react-native';

import type { LearnBootstrap } from '@/api/types';
import { getLanguage } from '@/config/languages';
import { LessonScreen } from '@/screens/learn/LessonScreen';
import { type StreamFixture, streamResponse } from '../../../testing/fakeStream';

const mockFetchBootstrap = jest.fn();
const tamil = getLanguage('tamil')!;

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/agent/usePlanDesign', () => ({
  ...jest.requireActual('@/agent/usePlanDesign'),
  usePlanDesign: () => jest.requireActual('@/agent/usePlanDesign').idlePlanActions,
}));
jest.mock('@/api/bootstrap', () => ({
  ...jest.requireActual('@/api/bootstrap'),
  fetchLearnBootstrap: (...args: unknown[]) => mockFetchBootstrap(...args),
}));
jest.mock('@/api/memory', () => ({
  ...jest.requireActual('@/api/memory'),
  fetchMemory: jest.fn(async () => null),
  postExtractTaught: jest.fn(async () => []),
  postWordMeanings: jest.fn(async () => true),
}));
jest.mock('@/api/time', () => ({ postStudyTime: jest.fn(async () => null) }));
jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <MockView testID={`link:${href}`}>{children}</MockView>,
}));
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ signOut: jest.fn(), getAccessToken: () => 'tok' }),
}));

const fetchMock = jest.fn();

const reply = (text: string): StreamFixture => ({
  description: text,
  chunks: [`data: ${JSON.stringify({ type: 'text_delta', delta: text })}\n\n`, 'data: {"type":"done","messages":[]}\n\n'],
});

const bootstrap = (initialMessages: unknown[]): LearnBootstrap => ({
  language: 'tamil',
  languageName: 'Tamil',
  initialMessages,
  initialMemory: null,
  initialExtractItems: [],
  practiceHandoff: null,
  practiceNudge: null,
  initialTotalSeconds: 0,
});

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

describe('LessonScreen with the real useLesson and useAgent', () => {
  it('shows the start reply, then the typed message and its reply', async () => {
    mockFetchBootstrap.mockResolvedValue(bootstrap([]));
    fetchMock.mockImplementationOnce(async () => streamResponse(reply('Vanakkam'))).mockImplementationOnce(async () => streamResponse(reply('Nice')));

    await render(<LessonScreen language={tamil} />);

    await waitFor(() => expect(screen.getAllByTestId('bubble-assistant')).toHaveLength(1));
    expect(screen.getByText('Vanakkam')).toBeTruthy();
    await waitFor(() => expect(screen.queryAllByTestId('waiting-dot')).toHaveLength(0));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).newMessage).toBe('__lesson_start__');

    await fireEvent.changeText(screen.getByPlaceholderText('Message your Tamil tutor...'), 'hello');
    await fireEvent.press(screen.getByLabelText('Send'));

    await waitFor(() => expect(screen.getAllByTestId('bubble-user')).toHaveLength(1));
    expect(screen.getByText('hello')).toBeTruthy();
    await waitFor(() => expect(screen.getAllByTestId('bubble-assistant')).toHaveLength(2));
    expect(screen.getByText('Nice')).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).newMessage).toBe('hello');
    await waitFor(() => expect(screen.queryAllByTestId('waiting-dot')).toHaveLength(0));
    expect(screen.getByLabelText('Send').props.accessibilityState.disabled).toBe(true);
  });

  it('with a history of only the start trigger: renders nothing, sends no start turn, but a typed message still shows', async () => {
    mockFetchBootstrap.mockResolvedValue(bootstrap([{ role: 'user', content: '__lesson_start__' }]));
    fetchMock.mockImplementation(async () => streamResponse(reply('Nice')));

    await render(<LessonScreen language={tamil} />);

    await screen.findByPlaceholderText('Message your Tamil tutor...');
    expect(screen.queryAllByTestId('bubble-assistant')).toHaveLength(0);
    expect(screen.queryAllByTestId('bubble-user')).toHaveLength(0);
    expect(screen.queryAllByTestId('waiting-dot')).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('Message your Tamil tutor...'), 'hello');
    await fireEvent.press(screen.getByLabelText('Send'));

    await waitFor(() => expect(screen.getAllByTestId('bubble-user')).toHaveLength(1));
    await waitFor(() => expect(screen.getAllByTestId('bubble-assistant')).toHaveLength(1));
  });

  it('with a 40-item history renders the newest item and, after Send, the new user bubble', async () => {
    const history = Array.from({ length: 20 }, (_, n) => [
      { role: 'user', content: `U${n + 1}` },
      { role: 'assistant', content: [{ type: 'text', text: `A${n + 1}` }] },
    ]).flat();
    mockFetchBootstrap.mockResolvedValue(bootstrap(history));
    fetchMock.mockImplementation(() => new Promise(() => {}));

    await render(<LessonScreen language={tamil} />);

    await screen.findByPlaceholderText('Message your Tamil tutor...');
    expect(screen.getByText('A20')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('Message your Tamil tutor...'), 'hello');
    await fireEvent.press(screen.getByLabelText('Send'));
    await waitFor(() => expect(screen.getByText('hello')).toBeTruthy());
    let node: { props: any; parent: any } | null = screen.getByTestId('message-list');
    while (node && node.props.data === undefined) node = node.parent;
    const list = node?.props;
    expect(list?.inverted).toBe(true);
    expect(list?.data[0]).toMatchObject({ kind: 'user_message', text: 'hello' });
  });
});
