import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

const HALF_MS = 1000;

export function usePulse(active: boolean): Animated.Value {
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (live) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    opacity.setValue(1);
    if (!active || reduced !== false) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, duration: HALF_MS, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: HALF_MS, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduced, opacity]);

  return opacity;
}
