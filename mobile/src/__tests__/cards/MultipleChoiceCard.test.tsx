import { fireEvent, render, screen } from '@testing-library/react-native';

import { MultipleChoiceCard } from '@/cards/MultipleChoiceCard';
import { colors, faded } from '@/theme/tokens';
import { WithVerdict } from '../../../testing/withVerdict';

const input = { question: 'Which means hello?', options: ['namaskara', 'dhanyavada', 'shubha'], correct_index: 0, explanation: 'Because.' };

function card(props: Partial<React.ComponentProps<typeof MultipleChoiceCard>> = {}, verdict?: { correct: boolean; correctForm?: string }) {
  return (
    <WithVerdict cardId="c1" verdict={verdict}>
      <MultipleChoiceCard input={input} submitted={false} toolCallId="c1" onSubmit={jest.fn()} {...props} />
    </WithVerdict>
  );
}

const option = (i: number) => screen.getByTestId(`option-${i}`);

describe('MultipleChoiceCard', () => {
  it('renders fresh: question, lettered options, no explanation, active frame', async () => {
    await render(card());
    expect(screen.getByText('Multiple Choice')).toBeTruthy();
    expect(screen.getByText('Which means hello?')).toHaveStyle({ fontSize: 15, fontWeight: '500' });
    expect(screen.getByText('A')).toHaveStyle({ fontSize: 13, fontWeight: '700' });
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('shubha')).toBeTruthy();
    expect(screen.queryByText('Because.')).toBeNull();
    expect(option(0)).toHaveStyle({ minHeight: 44, borderRadius: 6, borderWidth: 1.5, borderColor: colors.border, paddingVertical: 11, paddingHorizontal: 14 });
    expect(screen.getByTestId('option-letter-0')).toHaveStyle({ width: 24, height: 24, backgroundColor: colors.border });
  });

  it('submits at once with the website result and ignores later taps', async () => {
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await fireEvent.press(option(1));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.press(option(2));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ selected_index: 1, selected: 'dhanyavada', toolCallId: 'c1' });
    expect(option(1)).toHaveStyle({ borderColor: colors.accent, backgroundColor: colors.accentTint });
  });

  it('accepts a JSON string of options', async () => {
    const onSubmit = jest.fn();
    await render(card({ input: { ...input, options: JSON.stringify(input.options) }, onSubmit }));
    await fireEvent.press(option(2));
    expect(onSubmit).toHaveBeenCalledWith({ selected_index: 2, selected: 'shubha', toolCallId: 'c1' });
  });

  it('shows "This card could not be shown" for invalid options', async () => {
    await render(card({ input: { ...input, options: 'nope' } }));
    expect(screen.getByText('This card could not be shown')).toBeTruthy();
    expect(screen.queryByTestId('option-0')).toBeNull();
  });

  it('submitted right: selected option is correct, others faded, band without answer', async () => {
    await render(card({ submitted: true, result: { selected_index: 0, selected: 'namaskara', toolCallId: 'c1' } }, { correct: true }));
    expect(option(0)).toHaveStyle({ borderColor: colors.correct, backgroundColor: colors.correctBg });
    expect(option(1)).toHaveStyle({ opacity: faded });
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.queryByText(/Answer:/)).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });

  it('submitted wrong: selected is wrong, the correct_index option is correct, band shows options[correct_index]', async () => {
    await render(card({ submitted: true, result: { selected_index: 1, selected: 'dhanyavada', toolCallId: 'c1' } }, { correct: false }));
    expect(option(1)).toHaveStyle({ borderColor: colors.wrong, backgroundColor: colors.wrongBg });
    expect(option(0)).toHaveStyle({ borderColor: colors.correct, backgroundColor: colors.correctBg });
    expect(option(2)).toHaveStyle({ opacity: faded });
    expect(screen.getByText('Answer: namaskara')).toBeTruthy();
  });

  it('prefers the verdict correctForm for the band answer', async () => {
    await render(card({ submitted: true, result: { selected_index: 1, selected: 'dhanyavada', toolCallId: 'c1' } }, { correct: false, correctForm: 'namaskaara' }));
    expect(screen.getByText('Answer: namaskaara')).toBeTruthy();
  });

  it('submitted without a verdict: selected highlighted, others disabled, no band', async () => {
    await render(card({ submitted: true, result: { selected_index: 2, selected: 'shubha', toolCallId: 'c1' } }));
    expect(option(2)).toHaveStyle({ borderColor: colors.accent, backgroundColor: colors.accentTint });
    expect(option(0)).toHaveStyle({ opacity: faded });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });

  it('skipped: all options disabled and no band', async () => {
    const onSubmit = jest.fn();
    await render(card({ submitted: true, result: { skipped: true } as never, onSubmit }, { correct: false }));
    for (const i of [0, 1, 2]) expect(option(i)).toHaveStyle({ opacity: faded, borderColor: colors.border });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
    await fireEvent.press(option(0));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
