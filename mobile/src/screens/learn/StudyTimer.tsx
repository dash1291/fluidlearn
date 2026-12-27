import { Clock } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { colors, typeScale } from '@/theme/tokens';
import { formatSessionTime } from '@/time/formatStudyTime';

export function StudyTimer({ sessionSeconds }: { sessionSeconds: number }) {
  return (
    <View style={styles.row} testID="study-timer">
      <Clock size={16} strokeWidth={1.75} color={colors.textMuted} />
      <Text style={styles.text}>{formatSessionTime(sessionSeconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { fontSize: typeScale.small, fontWeight: '400', color: colors.textMuted, fontVariant: ['tabular-nums'] },
});
