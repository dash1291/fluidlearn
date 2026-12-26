import type { DisplayItem } from '@fluid/ui/types';
import { StyleSheet, Text, View } from 'react-native';

import { cardRegistry } from '@/agent/cardRegistry';
import { colors, typeScale } from '@/theme/tokens';

type Props = {
  item: Extract<DisplayItem, { kind: 'exercise' }>;
  onSubmit: (toolCallId: string, result: unknown) => void;
};

export function CardHost({ item, onSubmit }: Props) {
  const Card = cardRegistry[item.toolName];

  if (!Card) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.muted}>This card could not be shown</Text>
        <Text style={styles.muted}>{item.toolName}</Text>
      </View>
    );
  }

  return (
    <Card
      input={item.input}
      submitted={item.submitted}
      result={item.result}
      toolCallId={item.toolCallId}
      onSubmit={(result: unknown) => onSubmit(item.toolCallId, result)}
    />
  );
}

const styles = StyleSheet.create({
  fallback: { gap: 2 },
  muted: { color: colors.textMuted, fontSize: typeScale.small },
});
