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

  it('gives the plan hook the bootstrap memory and a refresh that refetches it', async () => {
    const memory = { learningPlan: { goal: 'g' } };
    const fresh = { learningPlan: { goal: 'g2' } };
    mockFetchBootstrap.mockResolvedValueOnce({ ...bootstrap, initialMemory: memory });
    await render(<LessonScreen language={kannada} />);
    await waitFor(() => expect(mockUsePlanDesign).toHaveBeenCalled());
    const first = mockUsePlanDesign.mock.calls[0][0];
    expect(first).toMatchObject({ language: 'kannada', memory, initialMessages: bootstrap.initialMessages });
    expect(first.getAccessToken()).toBe('tok');

    mockFetchBootstrap.mockResolvedValueOnce({ ...bootstrap, initialMemory: fresh });
    let returned: unknown;
    await act(async () => {
      returned = await first.refreshMemory();
    });
    expect(returned).toBe(fresh);
    expect(mockFetchBootstrap).toHaveBeenLastCalledWith('kannada', expect.any(Function));
    expect(mockUsePlanDesign.mock.calls.at(-1)?.[0].memory).toBe(fresh);
  });

  it('refreshMemory returns null when the refetch fails', async () => {
    await render(<LessonScreen language={kannada} />);
    await waitFor(() => expect(mockUsePlanDesign).toHaveBeenCalled());
    mockFetchBootstrap.mockRejectedValueOnce(new Error('offline'));
    let returned: unknown = 'unset';
    await act(async () => {
      returned = await mockUsePlanDesign.mock.calls[0][0].refreshMemory();
    });
    expect(returned).toBeNull();
  });

  it('passes the bootstrap initialMessages and the language to the lesson hook', async () => {
    await render(<LessonScreen language={kannada} />);

    await waitFor(() => expect(mockUseLesson).toHaveBeenCalled());
    expect(mockUseLesson).toHaveBeenLastCalledWith({
      language: 'kannada',
      languageName: 'Kannada',
      initialMessages: bootstrap.initialMessages,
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

  it('calls signOut from the Sign out button', async () => {
    await render(<LessonScreen language={kannada} />);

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
