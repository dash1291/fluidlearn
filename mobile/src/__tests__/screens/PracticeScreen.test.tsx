import type { DisplayItem } from '@fluid/ui/types';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { View as MockView } from 'react-native';

import { BootstrapError } from '@/api/bootstrap';
import type { PracticeBootstrap } from '@/api/types';
import { getLanguage } from '@/config/languages';
import { PracticeScreen } from '@/screens/practice/PracticeScreen';

const mockStart = jest.fn();
const mockAbandon = jest.fn();
const mockUsePractice = jest.fn();
const mockSend = jest.fn();
const mockSignOut = jest.fn();
const mockFetchMemory = jest.fn();
const mockPostTime = jest.fn();
const mockExtract = jest.fn();
const kannada = getLanguage('kannada')!;
let mockPractice: { displayItems: DisplayItem[]; isStreaming: boolean; progress: { answered: number; size: number } };

const bootstrap = (over: Partial<PracticeBootstrap> = {}): PracticeBootstrap => ({
  sessionId: 's1',
  language: 'kannada',
  languageName: 'Kannada',
  initialSize: 5,
  initialMessages: [{ role: 'user', content: 'x' }],
  initialAnswered: 1,
  initialMemory: null,
  learnSummary: 'sum',
  material: 'mat',
  initialTotalSeconds: 0,
  ...over,
});

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/agent/usePractice', () => ({
  usePractice: (props: unknown) => {
    mockUsePractice(props);
    return { ...mockPractice, sendUserMessage: mockSend, submitExerciseResult: jest.fn() };
  },
}));
jest.mock('@/api/practice', () => ({
  startPracticeSession: (...a: unknown[]) => mockStart(...a),
  abandonPractice: (...a: unknown[]) => mockAbandon(...a),
}));
jest.mock('@/api/memory', () => ({
  ...jest.requireActual('@/api/memory'),
  fetchMemory: (...a: unknown[]) => mockFetchMemory(...a),
  postWordMeanings: jest.fn(async () => true),
  postExtractTaught: (...a: unknown[]) => mockExtract(...a),
}));
jest.mock('@/api/time', () => ({ postStudyTime: (...a: unknown[]) => mockPostTime(...a) }));
jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <MockView testID={`link:${href}`}>{children}</MockView>
  ),
}));
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ signOut: mockSignOut, getAccessToken: () => 'tok' }),
}));

beforeEach(() => {
  [mockStart, mockAbandon, mockUsePractice, mockSend, mockSignOut, mockFetchMemory, mockPostTime, mockExtract].forEach((m) => m.mockReset());
  mockPostTime.mockResolvedValue(null);
  mockStart.mockResolvedValue(bootstrap());
  mockAbandon.mockResolvedValue('abandoned');
  mockPractice = { displayItems: [], isStreaming: false, progress: { answered: 1, size: 5 } };
});

describe('PracticeScreen', () => {
  it('shows the empty state with a link to Learn', async () => {
    mockStart.mockResolvedValue({ empty: true, initialTotalSeconds: 0 });
    await render(<PracticeScreen language={kannada} />);

    expect(await screen.findByText('Nothing to practise yet. Keep learning and come back.')).toBeTruthy();
    expect(screen.getByText('Go to Learn')).toBeTruthy();
    expect(screen.getByTestId('mode-practice')).toBeTruthy();
    expect(mockUsePractice).not.toHaveBeenCalled();
  });

  it('renders the header with Practice active, the progress and the composer, and passes the session to the hook', async () => {
    await render(<PracticeScreen language={kannada} />);

    expect(await screen.findByText('1 of 5')).toBeTruthy();
    expect(mockStart).toHaveBeenCalledWith('kannada', expect.any(Function));
    expect(screen.getByTestId('mode-practice')).toHaveProp('accessibilityState', { selected: true });
    expect(screen.getByTestId('progress-fill')).toHaveStyle({ width: '20%' });
    expect(screen.getByText('Start over')).toBeTruthy();
    expect(screen.getByPlaceholderText('Message your Kannada tutor...')).toBeTruthy();
    expect(mockUsePractice).toHaveBeenCalledWith(
      expect.objectContaining({
        language: 'kannada',
        languageName: 'Kannada',
        sessionId: 's1',
        learnSummary: 'sum',
        material: 'mat',
        initialMessages: [{ role: 'user', content: 'x' }],
        initialProgress: { answered: 1, size: 5 },
      }),
    );
  });

  it('hides Start over when every item is answered and when a summary item exists', async () => {
    mockPractice.progress = { answered: 5, size: 5 };
    const { unmount } = await render(<PracticeScreen language={kannada} />);
    expect(await screen.findByText('5 of 5')).toBeTruthy();
    expect(screen.queryByText('Start over')).toBeNull();
    await unmount();

    mockPractice = {
      ...mockPractice,
      progress: { answered: 4, size: 5 },
      displayItems: [
        { kind: 'exercise', id: 'e', toolCallId: 'c', toolName: 'show_practice_summary', input: { score: 1, size: 5, results: [], areas: [], pastScores: [] }, submitted: false },
      ],
    };
    await render(<PracticeScreen language={kannada} />);
    expect(await screen.findByText('4 of 5')).toBeTruthy();
    expect(screen.queryByText('Start over')).toBeNull();
  });

  it('Start over abandons the session then loads a new one', async () => {
    mockStart.mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(bootstrap({ sessionId: 's2', initialAnswered: 0, initialMessages: [] }));
    await render(<PracticeScreen language={kannada} />);

    await fireEvent.press(await screen.findByText('Start over'));

    await waitFor(() => expect(mockAbandon).toHaveBeenCalledWith('s1', expect.any(Function)));
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockUsePractice).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: 's2' })));
  });

  it('treats a 409 (finished) from abandon like success and re-runs the bootstrap', async () => {
    mockAbandon.mockResolvedValue('finished');
    mockStart.mockResolvedValueOnce(bootstrap()).mockResolvedValueOnce(bootstrap({ sessionId: 's3' }));
    await render(<PracticeScreen language={kannada} />);

    await fireEvent.press(await screen.findByText('Start over'));

    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mockUsePractice).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: 's3' })));
  });

  it('shows the error with Retry, and signs out on a 401', async () => {
    mockStart.mockRejectedValueOnce(new BootstrapError('failed', 'Could not load Practice (500)', 500));
    await render(<PracticeScreen language={kannada} />);
    expect(await screen.findByText('Could not load Practice (500)')).toBeTruthy();

    await fireEvent.press(screen.getByText('Retry'));
    await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('1 of 5')).toBeTruthy();

    mockStart.mockRejectedValue(new BootstrapError('unauthorized', 'Not signed in', 401));
    await fireEvent.press(screen.getByText('Start over'));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });

  it('never calls extract-taught', async () => {
    await render(<PracticeScreen language={kannada} />);
    await screen.findByText('1 of 5');
    await fireEvent.press(screen.getByLabelText('Vocabulary'));
    await act(async () => {});
    expect(mockExtract).not.toHaveBeenCalled();
  });

  it('shows the session timer in the header and the bootstrap total in the menu', async () => {
    mockStart.mockResolvedValue(bootstrap({ initialTotalSeconds: 125 }));
    await render(<PracticeScreen language={kannada} />);
    expect(await screen.findByText('0:00')).toBeTruthy();
    expect(screen.queryByText(/This session/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Menu'));
    expect(screen.getByText('Total studied 2m')).toBeTruthy();
  });

  it('reads the memory again when a turn completes', async () => {
    mockFetchMemory.mockResolvedValue(null);
    await render(<PracticeScreen language={kannada} />);
    await screen.findByText('1 of 5');
    await act(async () => {
      mockUsePractice.mock.calls.at(-1)?.[0].onTurnComplete();
    });
    expect(mockFetchMemory).toHaveBeenCalledWith('kannada', expect.any(Function));
  });

  it('opens the vocabulary drawer with the session memory', async () => {
    const initialMemory = { vocabulary: { a: { word: 'oota', translation: 'meal', firstSeen: 1 } } };
    mockStart.mockResolvedValue(bootstrap({ initialMemory }));
    await render(<PracticeScreen language={kannada} />);
    await fireEvent.press(await screen.findByLabelText('Vocabulary'));
    expect(await screen.findByText(/Kannada vocabulary/)).toBeTruthy();
    expect(screen.getByText('meal')).toBeTruthy();
  });

  it('has no Vocabulary button while loading or when the pool is empty', async () => {
    mockStart.mockResolvedValue({ empty: true, initialTotalSeconds: 0 });
    await render(<PracticeScreen language={kannada} />);
    await screen.findByText('Go to Learn');
    expect(screen.queryByLabelText('Vocabulary')).toBeNull();
  });
});
