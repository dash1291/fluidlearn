import { Volume2 } from 'lucide-react-native';
import { Animated } from 'react-native';

import { colors } from '@/theme/tokens';

import { Button } from './Button';
import { usePulse } from './usePulse';

type Props = {
  itemKey: string;
  speakingKey: string | null;
  onPress: () => void;
  size?: number;
};

export function SpeakerButton({ itemKey, speakingKey, onPress, size = 18 }: Props) {
  const active = speakingKey === itemKey;
  const opacity = usePulse(active);

  return (
    <Button
      variant="secondary"
      accessibilityLabel="Play pronunciation"
      onPress={onPress}
      icon={
        <Animated.View testID="speaker-icon" style={{ opacity, transform: [{ scale: active ? 1.25 : 1 }] }}>
          <Volume2 size={size} strokeWidth={1.75} color={colors.textMuted} />
        </Animated.View>
      }
    />
  );
}
