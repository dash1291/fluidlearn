import type { DisplayItem } from '@fluid/ui/types';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { FlatList } from 'react-native';

import { MessageList } from '@/screens/learn/MessageList';

const items: DisplayItem[] = [
  { kind: 'user_message', id: '1', text: 'my question' },
  { kind: 'assistant_text', id: '2', text: 'tutor **words**', isStreaming: false },
  { kind: 'error', id: '3', details: 'it broke' },
  { kind: 'summary', id: '4', text: 'earlier chat' },
  { kind: 'exercise', id: '5', toolCallId: 'c1', toolName: 'show_fill_blank', input: {}, submitted: false },
];

describe('MessageList', () => {
  it('renders each display item kind in its piece', async () => {
    await render(<MessageList items={items} isStreaming={false} />);

    expect(screen.getByTestId('bubble-user')).toHaveTextContent('my question');
    expect(screen.getByTestId('bubble-assistant')).toBeTruthy();
    expect(screen.getByText('words')).toHaveStyle({ fontWeight: '600' });
    expect(screen.getByTestId('bubble-error')).toHaveTextContent('it broke');
    expect(screen.getByText('earlier chat')).toBeTruthy();
    expect(screen.getByText('Card: show_fill_blank (not supported yet)')).toBeTruthy();
    expect(screen.queryByTestId('waiting-dot')).toBeNull();
  });

  it('shows WaitingDots while streaming with an empty newest assistant item', async () => {
    await render(
      <MessageList items={[{ kind: 'assistant_text', id: 'a', text: '', isStreaming: true }]} isStreaming />,
    );

    expect(screen.getAllByTestId('waiting-dot')).toHaveLength(3);
  });

  it('shows WaitingDots while streaming when the newest item is the learner message', async () => {
    await render(<MessageList items={[{ kind: 'user_message', id: '1', text: 'hi' }]} isStreaming />);

    expect(screen.getAllByTestId('waiting-dot')).toHaveLength(3);
  });

  it('shows the cursor, not the dots, once the newest assistant item has text', async () => {
    await render(
      <MessageList items={[{ kind: 'assistant_text', id: 'a', text: 'Hel', isStreaming: true }]} isStreaming />,
    );

    expect(screen.queryByTestId('waiting-dot')).toBeNull();
    expect(screen.getByTestId('streaming-cursor')).toBeTruthy();
  });

  describe('auto-scroll', () => {
    const scrollEvent = (y: number) => ({
      nativeEvent: {
        contentOffset: { x: 0, y },
        contentSize: { width: 300, height: 2000 },
        layoutMeasurement: { width: 300, height: 600 },
      },
    });

    it('follows new content at the bottom and stays put after the learner scrolls up', async () => {
      const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
      await render(<MessageList items={items} isStreaming={false} />);
      const list = screen.getByTestId("message-list");

      await fireEvent(list, 'contentSizeChange', 300, 2000);
      expect(scrollToEnd).toHaveBeenCalledTimes(1);

      await fireEvent.scroll(list, scrollEvent(100));
      await fireEvent(list, 'contentSizeChange', 300, 2100);
      expect(scrollToEnd).toHaveBeenCalledTimes(1);

      await fireEvent.scroll(list, scrollEvent(1400));
      await fireEvent(list, 'contentSizeChange', 300, 2200);
      expect(scrollToEnd).toHaveBeenCalledTimes(2);
      scrollToEnd.mockRestore();
    });
  });
});
