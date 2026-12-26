import 'expo-sqlite/localStorage/install';

import { Link } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typeScale } from '@/theme/tokens';
import { Button } from '@/ui/Button';

export type PracticeNudge = 'practise' | 'learn' | null;

export function asNudge(value: unknown): PracticeNudge {
  return value === 'practise' || value === 'learn' ? value : null;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Same key and value as the website's LearnNudge: today's local date, so the line returns the next day.
export const dismissKey = (language: string, nudge: 'practise' | 'learn') => `learn-nudge-dismissed:${language}:${nudge}`;

export function LearnNudge({ nudge, language, fromPractice = false }: { nudge: PracticeNudge; language: string; fromPractice?: boolean }) {
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!nudge) return;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(dismissKey(language, nudge));
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(stored === today());
  }, [language, nudge]);

  if (!nudge || fromPractice || dismissed !== false) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(dismissKey(language, nudge), today());
    } catch {}
  };

  return (
    <View style={styles.box} testID="learn-nudge">
      {nudge === 'practise' ? (
        <>
          <Text style={styles.text}>You&apos;ve got some practice to do</Text>
          <Link href={`/learn/${language}/practice`} asChild>
            <Button label="Practise now" icon={<ArrowRight size={14} strokeWidth={1.75} color={colors.onAccent} />} />
          </Link>
        </>
      ) : (
        <Text style={styles.text}>You&apos;ve got these down. Ready for something new?</Text>
      )}
      <Button variant="secondary" label="Dismiss" onPress={dismiss} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: spacing.headerSide,
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
  },
  text: { fontSize: typeScale.small, color: colors.text, textAlign: 'center' },
});
