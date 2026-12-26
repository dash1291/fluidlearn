import { Link } from 'expo-router';
import { BookOpen, ChevronLeft } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import type { Language } from '@/config/languages';
import { colors, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { ModeSwitch } from '@/ui/ModeSwitch';

type Props = {
  language: Language;
  active: 'learn' | 'practice' | null;
  onOpenVocabulary?: () => void;
  onSignOut?: () => void;
};

export function LearnHeader({ language, active, onOpenVocabulary, onSignOut }: Props) {
  const { signOut } = useAuth();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Link href="/" asChild>
          <Button
            variant="secondary"
            accessibilityLabel="Back"
            icon={<ChevronLeft size={18} strokeWidth={1.75} color={colors.text} />}
          />
        </Link>
        <Text style={styles.flag}>{language.flag}</Text>
        <Text style={styles.name}>{language.name}</Text>
        <View style={styles.spacer} />
        {onOpenVocabulary ? (
          <Button
            variant="secondary"
            label="Vocabulary"
            onPress={onOpenVocabulary}
            icon={<BookOpen size={18} strokeWidth={1.75} color={colors.text} />}
          />
        ) : null}
        <Button variant="secondary" label="Sign out" onPress={onSignOut ?? signOut} />
      </View>
      <View style={styles.switchRow}>
        <ModeSwitch language={language.code} active={active} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: spacing.headerTop,
    paddingHorizontal: spacing.headerSide,
    paddingBottom: spacing.headerBottom,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flag: { fontSize: typeScale.large },
  name: { color: colors.text, fontSize: typeScale.large, fontWeight: weights.semibold },
  spacer: { flex: 1 },
  switchRow: { alignItems: 'center' },
});
