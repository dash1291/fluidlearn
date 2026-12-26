import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';

import { faded } from '@/theme/tokens';
import { WaitingDots } from '@/ui/WaitingDots';

afterEach(() => jest.restoreAllMocks());

describe('WaitingDots', () => {
  it('renders three dots', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await render(<WaitingDots />);
    expect(screen.getAllByTestId('waiting-dot')).toHaveLength(3);
    await act(async () => {});
  });

  it('animates when reduced motion is off', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<WaitingDots />);
    await act(async () => {});
    expect(loop).toHaveBeenCalled();
  });

  it('starts no animation when reduced motion is on', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const loop = jest.spyOn(Animated, 'loop');
    const timing = jest.spyOn(Animated, 'timing');
    await render(<WaitingDots />);
    await act(async () => {});
    expect(screen.getAllByTestId('waiting-dot')).toHaveLength(3);
    expect(loop).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    for (const dot of screen.getAllByTestId('waiting-dot')) {
      expect(dot).toHaveStyle({ opacity: faded });
    }
  });
});
