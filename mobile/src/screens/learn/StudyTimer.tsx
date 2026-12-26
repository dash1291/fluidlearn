import { StyleSheet, Text, View } from 'react-native';

import { colors, typeScale } from '@/theme/tokens';
import { formatSessionTime, formatStudyTime } from '@/time/formatStudyTime';

export function StudyTimer({ sessionSeconds, totalSeconds }: { sessionSeconds: number; totalSeconds: number }) {
  return (
    <View style={styles.row} testID="study-timer">
      <Text style={styles.text}>This session {formatSessionTime(sessionSeconds)}</Text>
      <Text style={styles.text}>{'·'}</Text>
      <Text style={styles.text}>Total {formatStudyTime(totalSeconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingTop: 4 },
  text: { fontSize: typeScale.small, fontWeight: '400', color: colors.textMuted, fontVariant: ['tabular-nums'] },
});
