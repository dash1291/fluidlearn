import type { DisplayItem } from '@fluid/ui/types';
import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { cardRegistry } from '@/agent/cardRegistry';
import { CardHost } from '@/cards/CardHost';

type Exercise = Extract<DisplayItem, { kind: 'exercise' }>;
const item = (over: Partial<Exercise>): Exercise => ({
  kind: 'exercise',
  id: 'e1',
  toolCallId: 'c1',
  toolName: 'show_lesson',
  input: { title: 'Greetings', content: 'Say hello' },
  submitted: false,
  ...over,
});

describe('CardHost', () => {
  it('renders a registered tool with its props and routes onSubmit with the tool call id', async () => {
    const received = jest.fn();
    const Probe = (props: Record<string, unknown>) => {
      received(props);
      return <Text>probe</Text>;
    };
    const saved = cardRegistry.show_lesson;
    cardRegistry.show_lesson = Probe as never;
    const onSubmit = jest.fn();
    await render(
      <CardHost item={item({ result: { x: 1 }, submitted: true })} onSubmit={onSubmit} />,
    );
    cardRegistry.show_lesson = saved;

    const props = received.mock.calls[0][0];
    expect(props).toMatchObject({
      input: { title: 'Greetings', content: 'Say hello' },
      submitted: true,
      result: { x: 1 },
      toolCallId: 'c1',
    });
    props.onSubmit({ acknowledged: true });
    expect(onSubmit).toHaveBeenCalledWith('c1', { acknowledged: true });
  });

  it('renders the lesson card for show_lesson', async () => {
    await render(<CardHost item={item({})} onSubmit={jest.fn()} />);
    expect(screen.getByText('Greetings')).toBeTruthy();
    expect(screen.getByText('Got it')).toBeTruthy();
  });

  it('renders a muted fallback row with the tool name for an unknown tool', async () => {
    await render(<CardHost item={item({ toolName: 'show_mystery' })} onSubmit={jest.fn()} />);
    expect(screen.getByText('This card could not be shown')).toBeTruthy();
    expect(screen.getByText('show_mystery')).toBeTruthy();
  });

  it.each([
    ['show_fill_blank', 'Fill in the blank'],
    ['show_multiple_choice', 'Multiple choice'],
    ['show_flashcard', 'Flashcard'],
    ['set_learning_plan', 'Learning plan'],
  ])('renders %s as a pending card', async (toolName, label) => {
    await render(<CardHost item={item({ toolName, input: {}, submitted: true })} onSubmit={jest.fn()} />);
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('Not available in this version yet')).toBeTruthy();
    expect(screen.queryByText('Got it')).toBeNull();
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });

  it('registers every website tool', () => {
    expect(Object.keys(cardRegistry).sort()).toEqual(
      [
        'ask_choice',
        'record_answer_result',
        'set_learning_plan',
        'show_arrange',
        'show_fill_blank',
        'show_flashcard',
        'show_lesson',
        'show_multiple_choice',
        'show_pronunciation_drill',
        'show_translation',
        'show_vocabulary',
        'update_learning_plan',
      ].sort(),
    );
  });
});
