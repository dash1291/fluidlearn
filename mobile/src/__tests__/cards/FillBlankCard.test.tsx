import { fireEvent, render, screen } from '@testing-library/react-native';

import { FillBlankCard } from '@/cards/FillBlankCard';
import { colors } from '@/theme/tokens';
import { WithVerdict } from '../../../testing/withVerdict';

const input = { sentence_template: 'Say ___ to greet.', correct_answer: 'namaskara', answer_meaning: 'hello', translation: 'Say hello to greet.' };

function card(props: Partial<React.ComponentProps<typeof FillBlankCard>> = {}, verdict?: { correct: boolean; correctForm?: string }) {
  return (
    <WithVerdict cardId="c1" verdict={verdict}>
      <FillBlankCard input={input} submitted={false} toolCallId="c1" onSubmit={jest.fn()} {...props} />
    </WithVerdict>
  );
}

describe('FillBlankCard', () => {
  it('renders fresh: sentence parts, input, hint, disabled Submit; never the answer or its meaning', async () => {
    await render(card());
    expect(screen.getByText('Fill in the Blank')).toBeTruthy();
    expect(screen.getByText('Say')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
    expect(screen.getByText('to greet.')).toBeTruthy();
    expect(screen.getByTestId('blank-input')).toHaveStyle({ width: 120, minWidth: 80, borderBottomWidth: 2, borderBottomColor: colors.text });
    expect(screen.getByText('Say hello to greet.')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.queryByText('namaskara')).toBeNull();
    expect(screen.queryByText('hello')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('submits the trimmed answer from Submit and from the keyboard', async () => {
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await fireEvent.changeText(screen.getByTestId('blank-input'), '  namaskara ');
    await fireEvent.press(screen.getByText('Submit'));
    expect(onSubmit).toHaveBeenLastCalledWith({ answer: 'namaskara', toolCallId: 'c1' });
    await fireEvent(screen.getByTestId('blank-input'), 'submitEditing');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('does not submit an empty or blank answer', async () => {
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await fireEvent(screen.getByTestId('blank-input'), 'submitEditing');
    await fireEvent.changeText(screen.getByTestId('blank-input'), '   ');
    await fireEvent(screen.getByTestId('blank-input'), 'submitEditing');
    await fireEvent.press(screen.getByText('Submit'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('focus turns the underline to the accent colour', async () => {
    await render(card());
    await fireEvent(screen.getByTestId('blank-input'), 'focus');
    expect(screen.getByTestId('blank-input')).toHaveStyle({ borderBottomColor: colors.accent });
  });

  it('submitted right: answer in the correct style, band without answer', async () => {
    await render(card({ submitted: true, result: { answer: 'namaskara', toolCallId: 'c1' } }, { correct: true }));
    expect(screen.getByText('namaskara')).toHaveStyle({ color: colors.correct, backgroundColor: colors.correctBg, borderBottomColor: colors.correct });
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.queryByTestId('blank-input')).toBeNull();
    expect(screen.queryByText('Submit')).toBeNull();
  });

  it('submitted wrong: answer in the wrong style, band shows the correct form', async () => {
    await render(card({ submitted: true, result: { answer: 'x', toolCallId: 'c1' } }, { correct: false, correctForm: 'namaskara' }));
    expect(screen.getByText('x')).toHaveStyle({ color: colors.wrong, backgroundColor: colors.wrongBg, borderBottomColor: colors.wrong });
    expect(screen.getByText('Answer: namaskara')).toBeTruthy();
  });

  it('submitted without a verdict: plain submitted style, no band', async () => {
    await render(card({ submitted: true, result: { answer: 'x', toolCallId: 'c1' } }));
    expect(screen.getByText('x')).toHaveStyle({ color: colors.text, borderBottomColor: colors.text, fontWeight: '600' });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });

  it('skipped: ___ in the muted style and no band', async () => {
    await render(card({ submitted: true, result: { skipped: true } as never }, { correct: false }));
    expect(screen.getByText('___')).toHaveStyle({ color: colors.textMuted, borderBottomColor: colors.border });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });
});
