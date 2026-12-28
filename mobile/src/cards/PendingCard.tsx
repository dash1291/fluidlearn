import type { ExerciseComponent } from '@fluid/ui/types';
import { StyleSheet, Text } from 'react-native';

import { colors, typeScale } from '@/theme/tokens';

import { CardFrame } from './CardFrame';

export function pendingCard(label: string): ExerciseComponent {
  function PendingCard() {
    return (
      <CardFrame label={label} submitted>
        <Text style={styles.note}>Not available in this version yet</Text>
      </CardFrame>
    );
  }
  PendingCard.displayName = `PendingCard(${label})`;
  return PendingCard;
}

const styles = StyleSheet.create({
  note: { fontSize: typeScale.small, color: colors.textMuted },
});
