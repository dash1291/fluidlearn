import { isSkipped } from '@fluid/ui/types';
import { type ReactNode, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';

import { displayText } from '@/theme/fonts';
import { colors, elevation, radii, spacing, typeScale, weights } from '@/theme/tokens';
import { FeedbackBand } from '@/ui/FeedbackBand';

import type { Verdict } from './verdicts';

type Props = {
  label: string;
  title?: string;
  displayTitle?: boolean;
  submitted: boolean;
  result?: unknown;
  verdict?: Verdict;
  accentEdge?: boolean;
  children?: ReactNode;
};

const FADE_MS = 150;
const RISE = 6;

export function CardFrame({ label, title, displayTitle, submitted, result, verdict, accentEdge, children }: Props) {
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => progress.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] }));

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
    if (reduced === null) return;
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const fade = Animated.timing(progress, { toValue: 1, duration: FADE_MS, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [reduced, progress]);

  const showBand = submitted && !isSkipped(result) && !!verdict;

  return (
    <Animated.View
      testID="card-fade"
      style={[
        styles.wrapper,
        { opacity: progress, transform: [{ translateY: rise }] },
      ]}>
      <View
        testID="card-frame"
        style={[
          styles.card,
          submitted ? styles.completed : styles.active,
          accentEdge && styles.accentEdge,
        ]}>
        <View style={styles.header}>
          <Text style={styles.label}>{label}</Text>
          {title ? <Text style={[styles.title, displayTitle && displayText]}>{title}</Text> : null}
        </View>
        {children}
      </View>
      {showBand ? <FeedbackBand correct={verdict.correct} answer={verdict.correct ? undefined : verdict.correctForm} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: '100%', maxWidth: 520 },
  card: {
    borderWidth: 1,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: spacing.cardPaddingCompact,
  },
  active: { backgroundColor: colors.card, borderColor: colors.border, ...elevation },
  completed: { backgroundColor: colors.completed, borderColor: 'transparent' },
  accentEdge: { backgroundColor: colors.card, borderLeftWidth: 3, borderLeftColor: colors.accent },
  header: { gap: 4 },
  label: {
    fontSize: typeScale.small,
    fontWeight: weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.08 * typeScale.small,
    color: colors.textMuted,
  },
  title: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
});
