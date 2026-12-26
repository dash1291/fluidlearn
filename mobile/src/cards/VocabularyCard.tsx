import type { ExerciseComponentProps } from '@fluid/ui/types';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';

type VocabularyInput = {
  words: { word: string; tts_text?: string; translation: string; pronunciation?: string; example?: string }[];
};

export function VocabularyCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<VocabularyInput>) {
  return (
    <CardFrame label="Vocabulary" submitted={submitted} result={result}>
      <View style={styles.grid}>
        {input.words.map((w, i) => (
          <View key={i} testID="vocab-item" style={styles.item}>
            <View style={styles.wordRow}>
              <Text style={styles.word}>{w.word}</Text>
              <View testID="vocab-speaker-slot" style={styles.speakerSlot} />
            </View>
            {w.pronunciation ? (
              <Text testID="vocab-pronunciation" style={styles.pronunciation}>
                {w.pronunciation}
              </Text>
            ) : null}
            <Text style={styles.translation}>{w.translation}</Text>
            {w.example ? (
              <Text testID="vocab-example" style={styles.example}>
                {w.example}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      {submitted ? (
        <Text style={styles.submitted}>Reviewed</Text>
      ) : (
        <Button label="Got it" onPress={() => onSubmit({ acknowledged: true })} />
      )}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  item: {
    paddingVertical: 10,
    paddingHorizontal: spacing.messageGap,
    backgroundColor: colors.surface,
    borderRadius: radii.control,
    gap: 2,
  },
  wordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  word: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text, flexShrink: 1 },
  speakerSlot: { width: spacing.minTap, height: spacing.minTap },
  pronunciation: { fontSize: typeScale.small, fontStyle: 'italic', color: colors.textMuted },
  translation: { fontSize: typeScale.body, color: colors.textMuted },
  example: {
    fontSize: typeScale.small,
    color: colors.textMuted,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 4,
    marginTop: 2,
  },
  submitted: { fontSize: typeScale.small, color: colors.textMuted },
});
