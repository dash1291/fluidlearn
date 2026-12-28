import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, typeScale } from '@/theme/tokens';

export function SummaryNote({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.note}>
      <View testID="summary-pill" style={styles.pill}>
        <Text style={styles.muted}>Earlier conversation summarized</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)} hitSlop={8}>
        <Text style={[styles.muted, styles.toggle]}>View summary</Text>
      </Pressable>
      {open ? <Text style={styles.muted}>{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { alignSelf: 'center', maxWidth: '90%', alignItems: 'center', gap: 4, paddingVertical: 4 },
  pill: {
    paddingVertical: 2,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
  },
  muted: { color: colors.textMuted, fontSize: typeScale.small, textAlign: 'center' },
  toggle: { textDecorationLine: 'underline' },
});
