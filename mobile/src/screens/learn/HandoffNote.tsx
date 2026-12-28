import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, typeScale } from '@/theme/tokens';

export function HandoffNote({ areaCount }: { areaCount: number }) {
  return (
    <View style={styles.note}>
      <View testID="handoff-pill" style={styles.pill}>
        <Text style={styles.text}>
          From practice session: {areaCount} {areaCount === 1 ? 'area' : 'areas'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { alignItems: 'center', paddingTop: 8 },
  pill: {
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
  },
  text: { color: colors.textMuted, fontSize: typeScale.small, textAlign: 'center' },
});
