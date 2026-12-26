import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, typeScale, weights } from '@/theme/tokens';

export function LanguageNotFound() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Language not found</Text>
      <Link href="/" asChild>
        <Pressable accessibilityRole="link">
          <Text style={styles.link}>Back to languages</Text>
        </Pressable>
      </Link>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: typeScale.large, fontWeight: weights.semibold },
  link: { color: colors.accent, fontSize: typeScale.body },
});
