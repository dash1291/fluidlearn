import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';

import { colors, faded } from '@/theme/tokens';

const DOTS = [0, 1, 2];

export function WaitingDots() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [values] = useState(() => DOTS.map(() => new Animated.Value(0.25)));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduced !== false) return;
    const loops = values.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 200),
          Animated.timing(value, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0.25, duration: 300, useNativeDriver: true }),
          Animated.delay((DOTS.length - 1 - i) * 200),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [reduced, values]);

  return (
    <View accessibilityLabel="Waiting for the tutor" style={styles.row}>
      {DOTS.map((i) => (
        <Animated.View key={i} testID="waiting-dot" style={[styles.dot, { opacity: reduced ? faded : values[i] }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, paddingVertical: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.textMuted },
});
