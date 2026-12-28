import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChoiceCard } from '@/cards/ChoiceCard';
import { colors, faded } from '@/theme/tokens';

const input = {
  question: 'What next?',
  options: [{ label: 'Keep drilling', description: 'More of the same' }, { label: 'Move on' }],
};

describe('ChoiceCard', () => {
  it('renders fresh: question, options with descriptions, no letters', async () => {
    await render(<ChoiceCard input={input} submitted={false} onSubmit={jest.fn()} />);
    expect(screen.getByText('What next?')).toBeTruthy();
    expect(screen.getByText('Keep drilling')).toBeTruthy();
    expect(screen.getByText('More of the same')).toHaveStyle({ fontSize: 13, color: colors.textMuted });
    expect(screen.queryByText('A')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.card });
  });

  it('tapping an option submits { choice: label } once', async () => {
    const onSubmit = jest.fn();
    await render(<ChoiceCard input={input} submitted={false} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByText('Move on'));
    expect(onSubmit).toHaveBeenCalledWith({ choice: 'Move on' });
    await fireEvent.press(screen.getByText('Keep drilling'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('collapses to the chip once submitted with a known choice, with no frame', async () => {
    await render(<ChoiceCard input={input} submitted result={{ choice: 'Move on' }} onSubmit={jest.fn()} />);
    expect(screen.getByText('You chose: Move on')).toHaveStyle({ fontSize: 13, fontWeight: '600' });
    expect(screen.getByTestId('choice-chip')).toHaveStyle({ backgroundColor: colors.completed, borderRadius: 6 });
    expect(screen.queryByTestId('card-frame')).toBeNull();
    expect(screen.queryByText('What next?')).toBeNull();
  });

  it('collapses right after the tap, before the result arrives', async () => {
    const { rerender } = await render(<ChoiceCard input={input} submitted={false} onSubmit={jest.fn()} />);
    await fireEvent.press(screen.getByText('Move on'));
    await rerender(<ChoiceCard input={input} submitted onSubmit={jest.fn()} />);
    expect(screen.getByText('You chose: Move on')).toBeTruthy();
  });

  it('skipped: disabled options inside the completed frame, no collapse, no band', async () => {
    const onSubmit = jest.fn();
    await render(<ChoiceCard input={input} submitted result={{ skipped: true } as never} onSubmit={onSubmit} />);
    expect(screen.getByText('What next?')).toBeTruthy();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
    expect(screen.getByTestId('choice-option-0')).toHaveStyle({ opacity: faded });
    expect(screen.queryByText(/You chose/)).toBeNull();
    expect(screen.queryByTestId('feedback-band')).toBeNull();
    await fireEvent.press(screen.getByText('Move on'));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
