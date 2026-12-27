import type { DisplayItem } from '@fluid/ui/types';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { View as MockView } from 'react-native';

import { BootstrapError } from '@/api/bootstrap';
import type { LearnBootstrap } from '@/api/types';
import { getLanguage } from '@/config/languages';
import { LessonScreen } from '@/screens/learn/LessonScreen';

const mockSendUserMessage = jest.fn();
const mockSubmitExercise = jest.fn();
const mockSignOut = jest.fn();
const mockFetchBootstrap = jest.fn();
const mockFetchMemory = jest.fn();
const mockExtract = jest.fn();
const mockPostTime = jest.fn();
const mockUseLesson = jest.fn();
const mockUsePlanDesign = jest.fn();
const kannada = getLanguage('kannada')!;
let mockLesson: { displayItems: DisplayItem[]; isStreaming: boolean };

const bootstrap: LearnBootstrap = {
  language: 'kannada',
  languageName: 'Kannada',
  initialMessages: [{ role: 'user', content: 'hi' }],
  initialMemory: null,
  initialExtractItems: [],
  practiceHandoff: null,
  practiceNudge: null,
  initialTotalSeconds: 0,
};

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/agent/useLesson', () => ({
  useLesson: (props: unknown) => {
    mockUseLesson(props);
    return { ...mockLesson, sendUserMessage: mockSendUserMessage, submitExerciseResult: mockSubmitExercise };
  },
}));
jest.mock('@/agent/usePlanDesign', () => ({
  ...jest.requireActual('@/agent/usePlanDesign'),
  usePlanDesign: (options: unknown) => {
    mockUsePlanDesign(options);
    return jest.requireActual('@/agent/usePlanDesign').idlePlanActions;
  },
}));
jest.mock('@/api/bootstrap', () => ({
  ...jest.requireActual('@/api/bootstrap'),
  fetchLearnBootstrap: (...args: unknown[]) => mockFetchBootstrap(...args),
}));
jest.mock('@/api/memory', () => ({
  ...jest.requireActual('@/api/memory'),
  fetchMemory: (...args: unknown[]) => mockFetchMemory(...args),
  postExtractTaught: (...args: unknown[]) => mockExtract(...args),
  postWordMeanings: jest.fn(async () => true),
}));
jest.mock('@/api/time', () => ({ postStudyTime: (...args: unknown[]) => mockPostTime(...args) }));
jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <MockView testID={`link:${href}`}>{children}</MockView>
  ),
}));
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ signOut: mockSignOut, getAccessToken: () => 'tok' }),
}));

beforeEach(() => {
  mockSendUserMessage.mockReset();
  mockSubmitExercise.mockReset();
  mockSignOut.mockReset();
  mockUseLesson.mockReset();
  mockUsePlanDesign.mockReset();
  mockFetchBootstrap.mockReset();
  mockFetchMemory.mockReset();
  mockExtract.mockReset();
  mockExtract.mockResolvedValue([]);
  mockPostTime.mockReset();
  mockPostTime.mockResolvedValue(null);
  mockFetchBootstrap.mockResolvedValue(bootstrap);
  mockLesson = { displayItems: [], isStreaming: false };
});

describe('LessonScreen', () => {
  it('shows the waiting dots and the header while the bootstrap loads, without starting the lesson', async () => {
    mockFetchBootstrap.mockReturnValue(new Promise(() => {}));
    await render(<LessonScreen language={kannada} />);

    expect(screen.getAllByTestId('waiting-dot')).toHaveLength(3);
    expect(screen.getByText('Kannada')).toBeTruthy();
    expect(mockUseLesson).not.toHaveBeenCalled();
    expect(mockFetchBootstrap).toHaveBeenCalledWith('kannada', expect.any(Function), undefined);
  });

  it('gives the plan hook the bootstrap memory and a refresh that reads GET /api/learn/memory', async () => {
    const memory = { learningPlan: { goal: 'g' } };
    const fresh = { learningPlan: { goal: 'g2' } };
    mockFetchBootstrap.mockResolvedValueOnce({ ...bootstrap, initialMemory: memory });
    await render(<LessonScreen language={kannada} />);
    await waitFor(() => expect(mockUsePlanDesign).toHaveBeenCalled());
    const first = mockUsePlanDesign.mock.calls[0][0];
    expect(first).toMatchObject({ language: 'kannada', memory, initialMessages: bootstrap.initialMessages });
    expect(first.getAccessToken()).toBe('tok');
    expect(mockFetchMemory).not.toHaveBeenCalled();

    mockFetchMemory.mockResolvedValueOnce(fresh);
    let returned: unknown;
    await act(async () => {
      returned = await first.refreshMemory();
    });
    expect(returned).toBe(fresh);
    expect(mockFetchMemory).toHaveBeenLastCalledWith('kannada', expect.any(Function));
    expect(mockFetchBootstrap).toHaveBeenCalledTimes(1);
    expect(mockUsePlanDesign.mock.calls.at(-1)?.[0].memory).toBe(fresh);
  });

  it('refreshMemory answers undefined when the read fails', async () => {
    await render(<LessonScreen language={kannada} />);
    await waitFor(() => expect(mockUsePlanDesign).toHaveBeenCalled());
    mockFetchMemory.mockResolvedValueOnce(undefined);
    let returned: unknown = 'unset';
    await act(async () => {
      returned = await mockUsePlanDesign.mock.calls[0][0].refreshMemory();
    });
    expect(returned).toBeUndefined();
  });

  it('reads the memory again when a turn completes', async () => {
    mockFetchMemory.mockResolvedValue(null);
    await render(<LessonScreen language={kannada} />);
    await waitFor(() => expect(mockUseLesson).toHaveBeenCalled());
    await act(async () => {
      mockUseLesson.mock.calls.at(-1)?.[0].onTurnComplete();
    });
    expect(mockFetchMemory).toHaveBeenCalledWith('kannada', expect.any(Function));
  });

  it('shows the session timer in the header and the bootstrap total in the menu', async () => {
    mockFetchBootstrap.mockResolvedValue({ ...bootstrap, initialTotalSeconds: 3725 });
    await render(<LessonScreen language={kannada} />);
    expect(await screen.findByText('0:00')).toBeTruthy();
    expect(screen.queryByText(/This session/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Menu'));
    expect(screen.getByText('Total studied 1h 2m')).toBeTruthy();
  });

  it('shows the practice nudge from the bootstrap', async () => {
    mockFetchBootstrap.mockResolvedValue({ ...bootstrap, practiceNudge: 'learn' });
    await render(<LessonScreen language={kannada} />);
    expect(await screen.findByText("You've got these down. Ready for something new?")).toBeTruthy();
  });

  it('opens the vocabulary drawer from the header with the bootstrap memory and extract items', async () => {
    mockFetchBootstrap.mockResolvedValue({
      ...bootstrap,
      initialExtractItems: [{ kind: 'word', text: 'haalu', meaning: 'milk' }],
    });
    await render(<LessonScreen language={kannada} />);
    await fireEvent.press(await screen.findByLabelText('Vocabulary'));
    expect(await screen.findByText(/Kannada vocabulary/)).toBeTruthy();
    expect(screen.getByText('haalu')).toBeTruthy();
    expect(screen.getByText('milk')).toBeTruthy();
  });

  it('posts extract-taught once after the bootstrap and appends the items to the drawer', async () => {
    mockExtract.mockResolvedValue([{ kind: 'word', text: 'neeru', meaning: 'water' }]);
    mockFetchBootstrap.mockResolvedValue({ ...bootstrap, initialExtractItems: [{ kind: 'word', text: 'haalu', meaning: 'milk' }] });
    await render(<LessonScreen language={kannada} />);
    await fireEvent.press(await screen.findByLabelText('Vocabulary'));
    expect(await screen.findByText('neeru')).toBeTruthy();
    expect(screen.getByText('haalu')).toBeTruthy();
    expect(mockExtract).toHaveBeenCalledTimes(1);
    expect(mockExtract).toHaveBeenCalledWith('kannada', expect.any(Function));
    expect(mockExtract.mock.calls[0][1]()).toBe('tok');
  });

  it('does not post extract-taught on the error path', async () => {
    mockFetchBootstrap.mockRejectedValue(new BootstrapError('failed', 'Could not load the lesson (500)', 500));
    await render(<LessonScreen language={kannada} />);
    await screen.findByText('Could not load the lesson (500)');
    expect(mockExtract).not.toHaveBeenCalled();
  });

  it('posts the study time before signing out', async () => {
    jest.useFakeTimers();
    try {
      await render(<LessonScreen language={kannada} />);
      await act(async () => {
        await Promise.resolve();
      });
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      await fireEvent.press(screen.getByLabelText('Menu'));
      await fireEvent.press(screen.getByText('Sign out'));
      expect(mockPostTime).toHaveBeenCalledWith('kannada', 3, expect.any(Function));
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('passes the bootstrap initialMessages and the language to the lesson hook', async () => {
    await render(<LessonScreen language={kannada} />);

    await waitFor(() => expect(mockUseLesson).toHaveBeenCalled());
    expect(mockUseLesson).toHaveBeenLastCalledWith({
      language: 'kannada',
      languageName: 'Kannada',
      initialMessages: bootstrap.initialMessages,
      onTurnComplete: expect.any(Function),
    });
    expect(screen.getByPlaceholderText('Message your Kannada tutor...')).toBeTruthy();
  });

  it('shows the error with Retry that calls the bootstrap again', async () => {
    mockFetchBootstrap.mockRejectedValueOnce(new BootstrapError('failed', 'Could not load the lesson (500)', 500));
    await render(<LessonScreen language={kannada} />);

    expect(await screen.findByText('Could not load the lesson (500)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Retry'));

    await waitFor(() => expect(mockFetchBootstrap).toHaveBeenCalledTimes(2));
    expect(await screen.findByPlaceholderText('Message your Kannada tutor...')).toBeTruthy();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('signs the learner out on a 401', async () => {
    mockFetchBootstrap.mockRejectedValue(new BootstrapError('unauthorized', 'Not signed in', 401));
    await render(<LessonScreen language={kannada} />);

    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  });

  it('sends the typed message through the hook', async () => {
    await render(<LessonScreen language={kannada} />);

    await fireEvent.changeText(await screen.findByPlaceholderText('Message your Kannada tutor...'), 'hello');
    await fireEvent.press(screen.getByLabelText('Send'));

    expect(mockSendUserMessage).toHaveBeenCalledWith('hello');
  });

  it('sends a card answer through the hook', async () => {
    mockLesson = {
      displayItems: [
        { kind: 'exercise', id: 'e', toolCallId: 'c1', toolName: 'show_lesson', input: { title: 'T', content: 'c' }, submitted: false },
      ],
      isStreaming: false,
    };
    await render(<LessonScreen language={kannada} />);

    await fireEvent.press(await screen.findByText('Got it'));

    expect(mockSubmitExercise).toHaveBeenCalledWith('c1', { acknowledged: true });
  });

  it('calls signOut from the menu', async () => {
    await render(<LessonScreen language={kannada} />);

    await fireEvent.press(screen.getByLabelText('Menu'));
    await fireEvent.press(screen.getByText('Sign out'));

    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('passes the practice session to the bootstrap and shows the handoff pill from its answer', async () => {
    mockFetchBootstrap.mockResolvedValue({ ...bootstrap, practiceHandoff: { sessionId: 'p1', areaCount: 3 } });
    await render(<LessonScreen language={kannada} practiceSession="p1" />);

    expect(await screen.findByTestId('handoff-pill')).toHaveTextContent('From practice session: 3 areas');
    expect(mockFetchBootstrap).toHaveBeenCalledWith('kannada', expect.any(Function), 'p1');
  });

  it('shows no handoff pill without a handoff', async () => {
    await render(<LessonScreen language={kannada} />);

    await screen.findByPlaceholderText('Message your Kannada tutor...');
    expect(screen.queryByTestId('handoff-pill')).toBeNull();
  });
});
