import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { SUPPORTED_LANGUAGES } from '@/config/languages';
import { displayText } from '@/theme/fonts';
import { colors, radii, typeScale, weights } from '@/theme/tokens';
import { AppHeader } from '@/ui/AppHeader';

export function LanguagePickerScreen() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <AppHeader title={<Text style={[displayText, styles.title]}>Fluid</Text>} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}>
        <Text style={styles.subtitle}>Learn a language with your AI tutor</Text>
        <View style={styles.grid}>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <Link key={lang.code} href={`/learn/${lang.code}`} asChild>
              <Pressable accessibilityRole="link" style={styles.card}>
                <Text style={styles.native}>{lang.nativeName}</Text>
                <Text style={styles.english}>{lang.name}</Text>
              </Pressable>
            </Link>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 16, gap: 32 },
  title: { color: colors.text, fontSize: typeScale.large },
  subtitle: { color: colors.textMuted, fontSize: typeScale.body, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    paddingVertical: 24,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 4,
  },
  native: { color: colors.text, fontSize: typeScale.title, fontWeight: weights.semibold },
  english: { color: colors.textMuted, fontSize: typeScale.body },
});
