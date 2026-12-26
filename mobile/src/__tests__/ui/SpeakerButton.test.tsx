import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';

import { SpeakerButton } from '@/ui/SpeakerButton';

afterEach(() => jest.restoreAllMocks());

const reduceMotion = (value: boolean) => jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(value);

describe('SpeakerButton', () => {
  it('is a labelled button that calls onPress', async () => {
    reduceMotion(false);
    const onPress = jest.fn();
    await render(<SpeakerButton itemKey="a" speakingKey={null} onPress={onPress} />);
    await act(async () => {});
    fireEvent.press(screen.getByLabelText('Play pronunciation'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('stays still at scale 1 when its key is not playing', async () => {
    reduceMotion(false);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<SpeakerButton itemKey="a" speakingKey="b" onPress={jest.fn()} />);
    await act(async () => {});
    expect(loop).not.toHaveBeenCalled();
    expect(screen.getByTestId('speaker-icon')).toHaveStyle({ transform: [{ scale: 1 }] });
  });

  it('scales to 1.25 and pulses while its key is playing', async () => {
    reduceMotion(false);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<SpeakerButton itemKey="a" speakingKey="a" onPress={jest.fn()} />);
    await act(async () => {});
    expect(loop).toHaveBeenCalled();
    expect(screen.getByTestId('speaker-icon')).toHaveStyle({ transform: [{ scale: 1.25 }] });
  });

  it('is static at 1.25 under reduced motion', async () => {
    reduceMotion(true);
    const loop = jest.spyOn(Animated, 'loop');
    await render(<SpeakerButton itemKey="a" speakingKey="a" onPress={jest.fn()} />);
    await act(async () => {});
    expect(loop).not.toHaveBeenCalled();
    expect(screen.getByTestId('speaker-icon')).toHaveStyle({ transform: [{ scale: 1.25 }], opacity: 1 });
  });
});
