import { useRouter } from 'expo-router';
import { BookOpen, Dumbbell, MessageCircle } from 'lucide-react-native';
import type { ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typeScale, weights } from '@/theme/tokens';

type Props = {
  language: string;
  active: 'learn' | 'practice' | null;
  onOpenVocabulary?: () => void;
};

type IconProps = { size?: number; strokeWidth?: number; color?: string };

export function TabBar({ language, active, onOpenVocabulary }: Props) {
  const router = useRouter();
  const go = (href: `/learn/${string}`) => () => router.replace(href);
  return (
    <View accessibilityRole="tablist" accessibilityLabel="Learn, practice or vocabulary" style={styles.row}>
      <Tab id="mode-learn" label="Learn" Icon={MessageCircle} selected={active === 'learn'} onPress={active === 'learn' ? undefined : go(`/learn/${language}`)} />
      <Tab
        id="mode-practice"
        label="Practice"
        Icon={Dumbbell}
        selected={active === 'practice'}
        onPress={active === 'practice' ? undefined : go(`/learn/${language}/practice`)}
      />
      {onOpenVocabulary ? (
        <Tab id="tab-vocabulary" label="Vocabulary" Icon={BookOpen} selected={false} onPress={onOpenVocabulary} />
      ) : null}
    </View>
  );
}

function Tab({
  id,
  label,
  Icon,
  selected,
  onPress,
}: {
  id: string;
  label: string;
  Icon: ComponentType<IconProps>;
  selected: boolean;
  onPress?: () => void;
}) {
  const color = selected ? colors.accent : colors.textMuted;
  return (
    <Pressable testID={id} accessibilityRole="tab" accessibilityState={{ selected }} onPress={onPress} style={styles.tab}>
      <Icon size={22} strokeWidth={1.75} color={color} />
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: spacing.minTap, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: typeScale.small, fontWeight: weights.medium },
});
