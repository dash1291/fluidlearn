import { fireEvent, render, screen } from '@testing-library/react-native';

import { ArrangeCard } from '@/cards/ArrangeCard';
import { colors, faded } from '@/theme/tokens';
import { WithVerdict } from '../../../testing/withVerdict';

const input = { words: ['hello', 'my', 'friend'], correct_order: ['hello', 'my', 'friend'], translation: 'Hello my friend' };

function card(props: Partial<React.ComponentProps<typeof ArrangeCard>> = {}, verdict?: { correct: boolean; correctForm?: string }) {
  return (
    <WithVerdict cardId="c1" verdict={verdict}>
      <ArrangeCard input={input} submitted={false} toolCallId="c1" onSubmit={jest.fn()} {...props} />
    </WithVerdict>
  );
}


describe('ArrangeCard', () => {
  it('renders fresh: hint, empty drop zone with placeholder, chips, disabled Submit; never correct_order', async () => {
    await render(card());
    expect(screen.getByText('Arrange')).toBeTruthy();
    expect(screen.getByText('Hello my friend')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.getByTestId('drop-zone')).toHaveStyle({ minHeight: 48, borderWidth: 2, borderStyle: 'dashed', borderRadius: 6 });
    expect(screen.getByText('Tap words below to build the sentence')).toBeTruthy();
    expect(screen.getByTestId('available-0')).toHaveStyle({ backgroundColor: colors.card, borderColor: colors.border, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 12 });
    expect(screen.getByText('hello')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('tapping an available chip places it; tapping a placed chip returns it to the end of the pool', async () => {
    await render(card());
    await fireEvent.press(screen.getByTestId('available-1'));
    expect(screen.queryByText('Tap words below to build the sentence')).toBeNull();
    expect(screen.getByTestId('placed-0')).toHaveStyle({ backgroundColor: colors.accentTint, borderColor: colors.accent });
    expect(screen.queryAllByTestId(/^available-/)).toHaveLength(2);
    await fireEvent.press(screen.getByTestId('placed-0'));
    expect(screen.queryAllByTestId(/^placed-/)).toHaveLength(0);
    const labels = screen.queryAllByTestId(/^available-/).map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(['hello', 'friend', 'my']);
  });

  it('submits a partial order with the website result', async () => {
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await fireEvent.press(screen.getByTestId('available-2'));
    await fireEvent.press(screen.getByTestId('available-0'));
    await fireEvent.press(screen.getByText('Submit'));
    expect(onSubmit).toHaveBeenCalledWith({ order: ['friend', 'hello'], toolCallId: 'c1' });
  });

  it('submitted right: placed chips are correct, pool hidden, band without answer', async () => {
    await render(card({ submitted: true, result: { order: ['hello', 'my', 'friend'], toolCallId: 'c1' } }, { correct: true }));
    expect(screen.getByTestId('placed-0')).toHaveStyle({ backgroundColor: colors.correctBg });
    expect(screen.getByText('hello')).toHaveStyle({ color: colors.correct });
    expect(screen.queryAllByTestId(/^available-/)).toHaveLength(0);
    expect(screen.queryByText('Submit')).toBeNull();
    expect(screen.getByText('Correct')).toBeTruthy();
  });

  it('submitted wrong: chips are wrong and the band shows the correct form', async () => {
    await render(card({ submitted: true, result: { order: ['my', 'hello'], toolCallId: 'c1' } }, { correct: false, correctForm: 'hello my friend' }));
    expect(screen.getByTestId('placed-1')).toHaveStyle({ backgroundColor: colors.wrongBg });
    expect(screen.getByText('Answer: hello my friend')).toBeTruthy();
  });

  it('submitted without a verdict: chips placed and faded, no band', async () => {
    await render(card({ submitted: true, result: { order: ['my'], toolCallId: 'c1' } }));
    expect(screen.getByTestId('placed-0')).toHaveStyle({ backgroundColor: colors.accentTint, opacity: faded });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });

  it('skipped: an empty zone with a faded dash, no pool, no band', async () => {
    await render(card({ submitted: true, result: { skipped: true } as never }, { correct: false }));
    expect(screen.getByText('—')).toHaveStyle({ opacity: faded });
    expect(screen.queryAllByTestId(/^placed-/)).toHaveLength(0);
    expect(screen.queryAllByTestId(/^available-/)).toHaveLength(0);
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });
});
