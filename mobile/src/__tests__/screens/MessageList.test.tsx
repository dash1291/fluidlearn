import type { DisplayItem, ExerciseComponentProps } from '@fluid/ui/types';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { FlatList, Text } from 'react-native';

import { cardRegistry } from '@/agent/cardRegistry';
import { CardFrame } from '@/cards/CardFrame';
import { useCardVerdict, VerdictProvider } from '@/cards/verdicts';
import { MessageList } from '@/screens/learn/MessageList';

const items: DisplayItem[] = [
  { kind: 'user_message', id: '1', text: 'my question' },
  { kind: 'assistant_text', id: '2', text: 'tutor **words**', isStreaming: false },
  { kind: 'error', id: '3', details: 'it broke' },
  { kind: 'summary', id: '4', text: 'earlier chat' },
  { kind: 'exercise', id: '5', toolCallId: 'c1', toolName: 'show_fill_blank', input: { sentence_template: 'Say ___ now.', correct_answer: 'x', answer_meaning: 'y' }, submitted: false },
];

describe('MessageList', () => {
  it('renders each display item kind in its piece', async () => {
    await render(<MessageList items={items} isStreaming={false} />);

    expect(screen.getByTestId('bubble-user')).toHaveTextContent('my question');
    expect(screen.getByTestId('bubble-assistant')).toBeTruthy();
    expect(screen.getByText('words')).toHaveStyle({ fontWeight: '600' });
    expect(screen.getByTestId('bubble-error')).toHaveTextContent('it broke');
    expect(screen.getByText('Earlier conversation summarized')).toBeTruthy();
    expect(screen.getByText('Fill in the Blank')).toBeTruthy();
    expect(screen.queryByTestId('waiting-dot')).toBeNull();
  });

  it('renders an exercise item through CardHost and routes its submit', async () => {
    const onSubmit = jest.fn();
    await render(
      <MessageList
        items={[
          {
            kind: 'exercise',
            id: 'e',
            toolCallId: 'c1',
            toolName: 'show_lesson',
            input: { title: 'Greetings', content: 'Hi' },
            submitted: false,
          },
        ]}
        isStreaming={false}
        onSubmit={onSubmit}
      />,
    );

    await fireEvent.press(screen.getByText('Got it'));
    expect(onSubmit).toHaveBeenCalledWith('c1', { acknowledged: true });
  });

  it('shows the FeedbackBand on the matching card once the verdict item publishes', async () => {
    const saved = cardRegistry.show_fill_blank;
    function ProbeCard({ submitted, result, toolCallId }: ExerciseComponentProps) {
      const verdict = useCardVerdict(toolCallId);
      return <CardFrame label="Probe" submitted={submitted} result={result} verdict={verdict} />;
    }
    cardRegistry.show_fill_blank = ProbeCard;
    const card = {
      kind: 'exercise' as const,
      id: 'e',
      toolCallId: 'c1',
      toolName: 'show_fill_blank',
      input: {},
      submitted: true,
      result: { answer: 'x' },
    };
    const verdict = {
      kind: 'exercise' as const,
      id: 'v',
      toolCallId: 'c1-verdict',
      toolName: 'record_answer_result',
      input: { correct: false, correctForm: 'namaskara', correction: '', recorded: true, cardToolCallId: 'c1' },
      submitted: false,
    };
    try {
      const { rerender } = await render(
        <VerdictProvider>
          <MessageList items={[card]} isStreaming={false} />
        </VerdictProvider>,
      );
      expect(screen.queryByTestId('feedback-band')).toBeNull();

      await rerender(
        <VerdictProvider>
          <MessageList items={[card, verdict]} isStreaming={false} />
        </VerdictProvider>,
      );
      expect(await screen.findByText('Not quite')).toBeTruthy();
      expect(screen.getByText('Answer: namaskara')).toBeTruthy();
      expect(screen.getAllByTestId('card-frame')).toHaveLength(1);
    } finally {
      cardRegistry.show_fill_blank = saved;
    }
  });

  it('renders no row for the verdict item', async () => {
    await render(
      <VerdictProvider>
        <MessageList
          items={[
            {
              kind: 'exercise',
              id: 'e',
              toolCallId: 'c1',
              toolName: 'show_fill_blank',
              input: { sentence_template: 'Say ___ now.', correct_answer: 'x', answer_meaning: 'y' },
              submitted: true,
              result: { answer: 'x' },
            },
            {
              kind: 'exercise',
              id: 'v',
              toolCallId: 'c1-verdict',
              toolName: 'record_answer_result',
              input: { correct: false, correctForm: 'namaskara', correction: '', recorded: true, cardToolCallId: 'c1' },
              submitted: false,
            },
          ]}
          isStreaming={false}
        />
      </VerdictProvider>,
    );

    expect(screen.queryByText('This card could not be shown')).toBeNull();
    expect(screen.getAllByText('Fill in the Blank')).toHaveLength(1);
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

    const more = (n: number): DisplayItem[] => [...items, ...Array.from({ length: n }, (_, i) => ({ kind: 'user_message' as const, id: `x${i}`, text: `more ${i}` }))];

    it('scrolls to the end on mount and when content size changes while at the bottom', async () => {
      const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
      await render(<MessageList items={items} isStreaming={false} />);
      expect(scrollToEnd).toHaveBeenCalledTimes(1);

      await fireEvent(screen.getByTestId('message-list'), 'contentSizeChange', 300, 2000);
      expect(scrollToEnd).toHaveBeenCalledTimes(2);
      scrollToEnd.mockRestore();
    });

    it('stops following after a user drag away from the bottom and resumes after a drag back', async () => {
      const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
      const { rerender } = await render(<MessageList items={items} isStreaming={false} />);
      const list = screen.getByTestId('message-list');
      expect(scrollToEnd).toHaveBeenCalledTimes(1);

      await fireEvent(list, 'scrollEndDrag', scrollEvent(100));
      await rerender(<MessageList items={more(1)} isStreaming={false} />);
      await fireEvent(list, 'contentSizeChange', 300, 2100);
      expect(scrollToEnd).toHaveBeenCalledTimes(1);

      await fireEvent(list, 'momentumScrollEnd', scrollEvent(1400));
      await rerender(<MessageList items={more(2)} isStreaming={false} />);
      expect(scrollToEnd).toHaveBeenCalledTimes(2);
      scrollToEnd.mockRestore();
    });

    it('does not change the flag on a programmatic scroll event', async () => {
      const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
      const { rerender } = await render(<MessageList items={items} isStreaming={false} />);
      const list = screen.getByTestId('message-list');

      await fireEvent.scroll(list, scrollEvent(100));
      await rerender(<MessageList items={more(1)} isStreaming={false} />);
      expect(scrollToEnd).toHaveBeenCalledTimes(2);

      await fireEvent(list, 'scrollBeginDrag', scrollEvent(100));
      await fireEvent.scroll(list, scrollEvent(1400));
      await rerender(<MessageList items={more(2)} isStreaming={false} />);
      expect(scrollToEnd).toHaveBeenCalledTimes(2);
      scrollToEnd.mockRestore();
    });
  });

  it('shows the practice handoff pill with the area count, singular and plural', async () => {
    const { rerender } = await render(<MessageList items={[]} isStreaming={false} handoffAreas={2} />);
    expect(screen.getByTestId('handoff-pill')).toHaveTextContent('From practice session: 2 areas');

    await rerender(<MessageList items={[]} isStreaming={false} handoffAreas={1} />);
    expect(screen.getByTestId('handoff-pill')).toHaveTextContent('From practice session: 1 area');

    await rerender(<MessageList items={[]} isStreaming={false} />);
    expect(screen.queryByTestId('handoff-pill')).toBeNull();
  });

  it('renders the top slot above the list', async () => {
    await render(<MessageList items={[]} isStreaming={false} topSlot={<Text>slot</Text>} />);

    expect(screen.getByText('slot')).toBeTruthy();
  });
});
