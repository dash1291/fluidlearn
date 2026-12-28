import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';

import { CardFrame } from '@/cards/CardFrame';
import { colors, radii } from '@/theme/tokens';

afterEach(() => jest.restoreAllMocks());

const verdictRight = { correct: true, correctForm: 'namaskara', correction: '' };
const verdictWrong = { correct: false, correctForm: 'namaskara', correction: 'x' };

describe('CardFrame', () => {
  it('shows the active look: card background, border, elevation, radius 14, padding 20', async () => {
    await render(
      <CardFrame label="Lesson" title="Greetings" submitted={false}>
        <Text>body</Text>
      </CardFrame>,
    );
    const frame = screen.getByTestId('card-frame');
    expect(frame).toHaveStyle({
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.card,
      padding: 20,
      gap: 16,
      elevation: 3,
    });
    expect(screen.getByText('Lesson')).toHaveStyle({ fontSize: 13, fontWeight: '600', textTransform: 'uppercase' });
    expect(screen.getByText('Greetings')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
  });

  it('shows the completed look: completed background, transparent border, no shadow', async () => {
    await render(
      <CardFrame label="Lesson" submitted>
        <Text>body</Text>
      </CardFrame>,
    );
    const frame = screen.getByTestId('card-frame');
    expect(frame).toHaveStyle({ backgroundColor: colors.completed, borderColor: 'transparent' });
    expect(frame).not.toHaveStyle({ elevation: 3 });
    expect(frame).not.toHaveStyle({ shadowOpacity: 0.08 });
  });

  it('adds a 3px accent left border when asked', async () => {
    await render(
      <CardFrame label="Lesson" submitted={false} accentEdge>
        <Text>body</Text>
      </CardFrame>,
    );
    expect(screen.getByTestId('card-frame')).toHaveStyle({ borderLeftWidth: 3, borderLeftColor: colors.accent });
  });

  it('shows the band below the card only when submitted, not skipped, with a verdict', async () => {
    const { rerender } = await render(
      <CardFrame label="L" submitted={false} verdict={verdictRight}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.queryByTestId('feedback-band')).toBeNull();

    await rerender(
      <CardFrame label="L" submitted result={{ skipped: true }} verdict={verdictRight}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.queryByTestId('feedback-band')).toBeNull();

    await rerender(
      <CardFrame label="L" submitted result={{ answer: 'x' }}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.queryByTestId('feedback-band')).toBeNull();

    await rerender(
      <CardFrame label="L" submitted result={{ answer: 'x' }} verdict={verdictRight}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.queryByText(/Answer:/)).toBeNull();
  });

  it('shows Not quite with the answer, and no correction', async () => {
    await render(
      <CardFrame label="L" submitted result={{}} verdict={verdictWrong}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.getByText('Answer: namaskara')).toBeTruthy();
    expect(screen.queryByText('x')).toBeNull();
  });

  it('omits the answer when correctForm is empty', async () => {
    await render(
      <CardFrame label="L" submitted result={{}} verdict={{ correct: false, correctForm: '' }}>
        <Text>b</Text>
      </CardFrame>,
    );
    expect(screen.getByText('Not quite')).toBeTruthy();
    expect(screen.queryByText(/Answer:/)).toBeNull();
  });

  it('fades in over 150 ms when reduced motion is off', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    await render(
      <CardFrame label="L" submitted={false}>
        <Text>b</Text>
      </CardFrame>,
    );
    await act(async () => {});
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1, duration: 150 }));
  });

  it('starts no fade when reduced motion is on and shows the card fully', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const timing = jest.spyOn(Animated, 'timing');
    await render(
      <CardFrame label="L" submitted={false}>
        <Text>b</Text>
      </CardFrame>,
    );
    await act(async () => {});
    expect(timing).not.toHaveBeenCalled();
    expect(screen.getByTestId('card-fade')).toHaveStyle({ opacity: 1 });
  });
});
