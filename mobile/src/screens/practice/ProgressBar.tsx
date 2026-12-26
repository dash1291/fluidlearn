import { StyleSheet, Text, View } from 'react-native';

import { colors, typeScale } from '@/theme/tokens';

type Props = { answered: number; size: number };

export function ProgressBar({ answered, size }: Props) {
  const percent = size > 0 ? Math.min(100, Math.round((100 * answered) / size)) : 0;
  return (
    <View style={styles.row}>
      <View
        testID="progress-track"
        accessibilityRole="progressbar"
        accessibilityLabel="Practice progress"
        accessibilityValue={{ min: 0, max: size, now: answered }}
        style={styles.track}>
        <View testID="progress-fill" style={[styles.fill, { width: `${percent}%` }]} />
      </View>
      {size > 0 ? (
        <Text style={styles.text}>
          {answered} of {size}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: colors.text },
  text: { fontSize: typeScale.small, color: colors.textMuted, fontVariant: ['tabular-nums'] },
});
