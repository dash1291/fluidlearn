import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { SUPPORTED_LANGUAGES } from '@/config/languages';
import { displayText } from '@/theme/fonts';
import { colors, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

export function LanguagePickerScreen() {
  const { user, signOut } = useAuth();
  const name = user?.email?.split('@')[0];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.menu}>
        {name ? <Text style={styles.menuName}>{name}</Text> : null}
        <Button variant="secondary" label="Sign out" onPress={signOut} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={[displayText, styles.title]}>Fluid</Text>
          <Text style={styles.subtitle}>Learn a language with your AI tutor</Text>
        </View>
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
  menu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10, padding: 16 },
  menuName: { color: colors.textMuted, fontSize: typeScale.small },
  content: { padding: 16, gap: 32 },
  header: { alignItems: 'center', gap: 8 },
  title: { color: colors.text, fontSize: typeScale.title },
  subtitle: { color: colors.textMuted, fontSize: typeScale.body },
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
