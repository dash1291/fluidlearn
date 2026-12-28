import { Check, X } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, typeScale, weights } from '@/theme/tokens';

type Props = { correct: boolean; answer?: string };

export function FeedbackBand({ correct, answer }: Props) {
  const fg = correct ? colors.correct : colors.wrong;
  const Icon = correct ? Check : X;
  return (
    <View
      testID="feedback-band"
      style={[styles.band, { backgroundColor: correct ? colors.correctBg : colors.wrongBg }]}>
      <Icon size={18} strokeWidth={1.75} color={fg} />
      <Text style={[styles.word, { color: fg }]}>{correct ? 'Correct' : 'Not quite'}</Text>
      {answer ? <Text style={styles.answer}>{`Answer: ${answer}`}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 10,
    rowGap: 4,
    marginTop: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.control,
  },
  word: { fontSize: typeScale.body, fontWeight: weights.semibold },
  answer: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
});
