import type { ReactNode } from 'react';
import { Pressable, type PressableProps, StyleSheet, Text } from 'react-native';

import { colors, faded, radii, spacing, typeScale, weights } from '@/theme/tokens';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  label?: string;
  variant?: 'primary' | 'secondary';
  icon?: ReactNode;
};

export function Button({ label, variant = 'primary', icon, disabled, ...rest }: Props) {
  const iconOnly = !label;
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...rest}
      style={[
        styles.base,
        primary ? styles.primary : styles.secondary,
        iconOnly && styles.iconOnly,
        disabled && styles.disabled,
      ]}>
      {icon}
      {label ? (
        <Text style={[primary ? styles.primaryText : styles.secondaryText, icon ? styles.gap : null]}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: spacing.minTap,
    borderRadius: radii.control,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  primary: { backgroundColor: colors.accent, paddingVertical: 8, paddingHorizontal: 20 },
  secondary: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  iconOnly: { width: spacing.minTap, paddingHorizontal: 0, paddingVertical: 0 },
  disabled: { opacity: faded },
  primaryText: { color: colors.onAccent, fontSize: typeScale.body, fontWeight: weights.medium },
  secondaryText: { color: colors.text, fontSize: typeScale.small, fontWeight: weights.medium },
  gap: { marginLeft: 6 },
});
