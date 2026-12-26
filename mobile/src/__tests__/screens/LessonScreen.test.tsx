import { View as MockView } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { DisplayItem } from '@fluid/ui/types';

import { getLanguage } from '@/config/languages';
import { LessonScreen } from '@/screens/learn/LessonScreen';

const mockSendUserMessage = jest.fn();
const mockSignOut = jest.fn();
const kannada = getLanguage('kannada')!;
let mockLesson: { displayItems: DisplayItem[]; isStreaming: boolean };

jest.mock('@/agent/useLesson', () => ({
  useLesson: () => ({ ...mockLesson, sendUserMessage: mockSendUserMessage }),
}));
jest.mock('expo-router', () => {
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <MockView testID={`link:${href}`}>{children}</MockView>
    ),
  };
});
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ signOut: mockSignOut }) }));

beforeEach(() => {
  mockSendUserMessage.mockReset();
  mockSignOut.mockReset();
  mockLesson = { displayItems: [], isStreaming: false };
});

describe('LessonScreen', () => {
  it('renders each display item kind', async () => {
    mockLesson.displayItems = [
      { kind: 'user_message', id: '1', text: 'my question' },
      { kind: 'assistant_text', id: '2', text: 'tutor words', isStreaming: false },
      { kind: 'error', id: '3', details: 'it broke' },
      { kind: 'summary', id: '4', text: 'earlier chat' },
      {
        kind: 'exercise',
        id: '5',
        toolCallId: 'c1',
        toolName: 'show_fill_blank',
        input: {},
        submitted: false,
      },
    ];
    await render(<LessonScreen language={kannada} />);

    expect(screen.getByText('my question')).toBeTruthy();
    expect(screen.getByText('tutor words')).toBeTruthy();
    expect(screen.getByText('it broke')).toBeTruthy();
    expect(screen.getByText('earlier chat')).toBeTruthy();
    expect(screen.getByText('Card: show_fill_blank (not supported yet)')).toBeTruthy();
  });

  it('shows a streaming indicator only while the tutor text streams', async () => {
    mockLesson.displayItems = [
      { kind: 'assistant_text', id: '2', text: 'partial', isStreaming: true },
    ];
    mockLesson.isStreaming = true;
    await render(<LessonScreen language={kannada} />);

    expect(screen.getByTestId('streaming-indicator')).toBeTruthy();
  });

  it('disables Send while streaming', async () => {
    mockLesson.isStreaming = true;
    await render(<LessonScreen language={kannada} />);

    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'hello');
    await fireEvent.press(screen.getByText('Send'));

    expect(mockSendUserMessage).not.toHaveBeenCalled();
  });

  it('disables Send when the input is empty', async () => {
    await render(<LessonScreen language={kannada} />);

    await fireEvent.press(screen.getByText('Send'));

    expect(mockSendUserMessage).not.toHaveBeenCalled();
  });

  it('calls sendUserMessage with the typed text and clears the input', async () => {
    await render(<LessonScreen language={kannada} />);

    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'hello');
    await fireEvent.press(screen.getByText('Send'));

    expect(mockSendUserMessage).toHaveBeenCalledWith('hello');
    expect(screen.getByPlaceholderText('Message').props.value).toBe('');
  });

  it('calls signOut from the Sign out button', async () => {
    await render(<LessonScreen language={kannada} />);

    await fireEvent.press(screen.getByText('Sign out'));

    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
