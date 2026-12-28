import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, lineHeights, radii, typeScale } from '@/theme/tokens';

type Props = { variant: 'user' | 'assistant' | 'error'; children: ReactNode };

const body = typeScale.body;

export function Bubble({ variant, children }: Props) {
  return (
    <View testID={`bubble-${variant}`} style={styles[variant]}>
      {typeof children === 'string' ? (
        <Text style={variant === 'assistant' ? styles.assistantText : styles.text}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  user: {
    alignSelf: 'flex-end',
    maxWidth: '75%',
    backgroundColor: colors.userBubble,
    borderRadius: radii.card,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  assistant: { alignSelf: 'flex-start', maxWidth: '85%' },
  error: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    backgroundColor: colors.wrongBg,
    borderWidth: 1,
    borderColor: colors.wrong,
    borderRadius: radii.card,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  text: { color: colors.text, fontSize: body, lineHeight: body * lineHeights.body },
  assistantText: { color: colors.text, fontSize: body, lineHeight: body * lineHeights.assistant },
});
