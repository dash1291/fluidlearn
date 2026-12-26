import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typeScale, weights } from '@/theme/tokens';

type Props = { language: string; active: 'learn' | 'practice' | null };

export function ModeSwitch({ language, active }: Props) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Learn or practice" style={styles.row}>
      <Part href={`/learn/${language}`} id="learn" label="Learn" on={active === 'learn'} />
      <Part
        href={`/learn/${language}/practice`}
        id="practice"
        label="Practice"
        on={active === 'practice'}
      />
    </View>
  );
}

function Part({
  href,
  id,
  label,
  on,
}: {
  href: `/learn/${string}`;
  id: string;
  label: string;
  on: boolean;
}) {
  return (
    <Link href={href} asChild>
      <Pressable
        testID={`mode-${id}`}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        style={[styles.part, on && styles.on]}>
        <Text style={[styles.text, on && styles.onText]}>{label}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    backgroundColor: colors.card,
  },
  part: {
    minHeight: spacing.minTap - 2,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control - 1,
  },
  on: { backgroundColor: colors.accent },
  text: { color: colors.text, fontSize: typeScale.body, fontWeight: weights.medium },
  onText: { color: colors.onAccent },
});
