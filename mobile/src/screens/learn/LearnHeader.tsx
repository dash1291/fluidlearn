import { Link } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';

import type { Language } from '@/config/languages';
import { colors, typeScale, weights } from '@/theme/tokens';
import { AppHeader } from '@/ui/AppHeader';
import { Button } from '@/ui/Button';

import { StudyTimer } from './StudyTimer';

type Props = {
  language: Language;
  sessionSeconds?: number;
  totalSeconds?: number;
  onSignOut?: () => void;
};

export function LearnHeader({ language, sessionSeconds, totalSeconds, onSignOut }: Props) {
  return (
    <AppHeader
      left={
        <Link href="/" asChild>
          <Button
            variant="secondary"
            accessibilityLabel="Back"
            icon={<ChevronLeft size={18} strokeWidth={1.75} color={colors.text} />}
          />
        </Link>
      }
      title={
        <>
          <Text style={styles.flag}>{language.flag}</Text>
          <Text style={styles.name}>{language.name}</Text>
        </>
      }
      right={sessionSeconds !== undefined ? <StudyTimer sessionSeconds={sessionSeconds} /> : null}
      totalSeconds={totalSeconds}
      onSignOut={onSignOut}
    />
  );
}

const styles = StyleSheet.create({
  flag: { fontSize: typeScale.large },
  name: { color: colors.text, fontSize: typeScale.large, fontWeight: weights.semibold },
});
