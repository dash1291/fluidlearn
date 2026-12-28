import type { DisplayItem, ExerciseComponentProps } from '@fluid/ui/types';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { FlatList, Text } from 'react-native';

import { cardRegistry } from '@/agent/cardRegistry';
import { CardFrame } from '@/cards/CardFrame';
import { useCardVerdict, VerdictProvider } from '@/cards/verdicts';
import { MessageList } from '@/screens/learn/MessageList';
import { WaitingDots } from '@/ui/WaitingDots';

const items: DisplayItem[] = [
  { kind: 'user_message', id: '1', text: 'my question' },
  { kind: 'assistant_text', id: '2', text: 'tutor **words**', isStreaming: false },
  { kind: 'error', id: '3', details: 'it broke' },
  { kind: 'summary', id: '4', text: 'earlier chat' },
  { kind: 'exercise', id: '5', toolCallId: 'c1', toolName: 'show_fill_blank', input: { sentence_template: 'Say ___ now.', correct_answer: 'x', answer_meaning: 'y' }, submitted: false },
];

function flatListProps(): any {
  let node: { props: any; parent: any } | null = screen.getByTestId('message-list');
  while (node && node.props.data === undefined) node = node.parent;
  return node?.props;
}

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

  describe('inverted list', () => {
    const listProps = flatListProps;

    it('is inverted and its data is the shown items, newest first', async () => {
      await render(<MessageList items={items.slice(0, 4)} isStreaming={false} />);

      expect(listProps().inverted).toBe(true);
      expect(listProps().data.map((i: DisplayItem) => i.id)).toEqual(['4', '3', '2', '1']);
    });

    it('leaves silent tool items out of the data', async () => {
      const verdict: DisplayItem = {
        kind: 'exercise',
        id: 'v',
        toolCallId: 'c1-verdict',
        toolName: 'record_answer_result',
        input: { correct: true, correctForm: '', correction: '', recorded: true, cardToolCallId: 'c1' },
        submitted: false,
      };
      await render(
        <VerdictProvider>
          <MessageList items={[items[0], verdict, items[1]]} isStreaming={false} />
        </VerdictProvider>,
      );

      expect(listProps().data.map((i: DisplayItem) => i.id)).toEqual(['2', '1']);
    });

    it('renders WaitingDots as the list header while waiting', async () => {
      await render(<MessageList items={[{ kind: 'user_message', id: '1', text: 'hi' }]} isStreaming />);

      const header = listProps().ListHeaderComponent;
      expect(header?.type).toBe(WaitingDots);
    });

    it('has no header when not waiting', async () => {
      await render(<MessageList items={items} isStreaming={false} />);

      expect(listProps().ListHeaderComponent).toBeUndefined();
    });

    it('renders the top slot above the list, outside its data and footer', async () => {
      await render(<MessageList items={items} isStreaming={false} topSlot={<Text>slot</Text>} />);

      const slot = screen.getByText('slot');
      let node: { props: any; parent: any } | null = slot;
      while (node && node.props.testID !== 'message-list') node = node.parent;
      expect(node).toBeNull();
      expect(listProps().ListFooterComponent).toBeUndefined();
    });

    it('does not call scrollToEnd on mount or when items grow', async () => {
      const scrollToEnd = jest.spyOn(FlatList.prototype, 'scrollToEnd').mockImplementation(() => {});
      const { rerender } = await render(<MessageList items={items} isStreaming={false} />);
      await rerender(<MessageList items={[...items, { kind: 'user_message', id: 'n', text: 'more' }]} isStreaming={false} />);

      expect(scrollToEnd).not.toHaveBeenCalled();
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
