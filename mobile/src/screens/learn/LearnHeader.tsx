import { Link } from 'expo-router';
import { BookOpen, ChevronLeft, Menu } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import type { Language } from '@/config/languages';
import { colors, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { HeaderMenu } from './HeaderMenu';
import { StudyTimer } from './StudyTimer';

type Props = {
  language: Language;
  active: 'learn' | 'practice' | null;
  sessionSeconds?: number;
  totalSeconds?: number;
  onOpenVocabulary?: () => void;
  onSignOut?: () => void;
};

export function LearnHeader({ language, sessionSeconds, totalSeconds, onOpenVocabulary, onSignOut }: Props) {
  const { signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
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
        {sessionSeconds !== undefined ? <StudyTimer sessionSeconds={sessionSeconds} /> : null}
        {onOpenVocabulary ? (
          <Button
            variant="secondary"
            accessibilityLabel="Vocabulary"
            onPress={onOpenVocabulary}
            icon={<BookOpen size={18} strokeWidth={1.75} color={colors.text} />}
          />
        ) : null}
        <Button
          variant="secondary"
          accessibilityLabel="Menu"
          onPress={() => setMenuOpen(true)}
          icon={<Menu size={18} strokeWidth={1.75} color={colors.text} />}
        />
      </View>
      <HeaderMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSignOut={onSignOut ?? signOut}
        totalSeconds={totalSeconds}
      />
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
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flag: { fontSize: typeScale.large },
  name: { color: colors.text, fontSize: typeScale.large, fontWeight: weights.semibold },
  spacer: { flex: 1 },
});
