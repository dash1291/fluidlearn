import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Language } from '@/config/languages';
import { colors, typeScale } from '@/theme/tokens';

import { LearnHeader } from './LearnHeader';

export function PracticePlaceholder({ language }: { language: Language }) {
  return (
    <SafeAreaView style={styles.container}>
      <LearnHeader language={language} active="practice" />
      <View style={styles.body}>
        <Text style={styles.text}>Practice arrives with M7</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.textMuted, fontSize: typeScale.body },
});
