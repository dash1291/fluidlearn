import { fireEvent, render, screen } from '@testing-library/react-native';

import { LessonCard } from '@/cards/LessonCard';
import { colors } from '@/theme/tokens';

const input = {
  title: 'Greetings',
  content: 'First line\n\nSecond line',
  examples: [{ native: 'namaskara', translation: 'hello' }],
};

describe('LessonCard', () => {
  it('renders the label, title, one paragraph per non-empty line and the examples', async () => {
    await render(<LessonCard input={input} submitted={false} toolCallId="c1" onSubmit={jest.fn()} />);

    expect(screen.getByText('Lesson')).toBeTruthy();
    expect(screen.getByText('Greetings')).toBeTruthy();
    expect(screen.getByText('First line')).toBeTruthy();
    expect(screen.getByText('Second line')).toBeTruthy();
    expect(screen.getByText('namaskara')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
    expect(screen.getByText('hello')).toHaveStyle({ color: colors.textMuted });
    expect(screen.getByTestId('card-frame')).toHaveStyle({ borderLeftWidth: 3, borderLeftColor: colors.accent });
  });

  it('omits the examples when there are none', async () => {
    await render(
      <LessonCard input={{ title: 'T', content: 'c' }} submitted={false} onSubmit={jest.fn()} />,
    );
    expect(screen.queryByTestId('lesson-examples')).toBeNull();
  });

  it('submits {acknowledged:true} from Got it', async () => {
    const onSubmit = jest.fn();
    await render(<LessonCard input={input} submitted={false} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByText('Got it'));
    expect(onSubmit).toHaveBeenCalledWith({ acknowledged: true });
  });

  it('shows Noted instead of the button once submitted', async () => {
    await render(<LessonCard input={input} submitted result={{ acknowledged: true }} onSubmit={jest.fn()} />);
    expect(screen.getByText('Noted')).toHaveStyle({ fontSize: 13, color: colors.textMuted });
    expect(screen.queryByText('Got it')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({
      backgroundColor: colors.card,
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
    });
    expect(screen.getByTestId('card-frame')).not.toHaveStyle({ elevation: 3 });
  });

  it('keeps the white background and accent edge when skipped', async () => {
    await render(<LessonCard input={input} submitted result={{ skipped: true }} onSubmit={jest.fn()} />);
    expect(screen.getByText('Noted')).toBeTruthy();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.card, borderLeftColor: colors.accent });
    expect(screen.queryByTestId('feedback-band')).toBeNull();
  });
});
