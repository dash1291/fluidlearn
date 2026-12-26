import type { ExerciseComponentProps } from '@fluid/ui/types';
import { StyleSheet, Text, View } from 'react-native';

import { useSpeech } from '@/audio/usePlayer';
import { colors, radii, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { SpeakerButton } from '@/ui/SpeakerButton';

import { CardFrame } from './CardFrame';
import { useSpeechCode } from './lessonContext';

type VocabularyInput = {
  words: { word: string; tts_text?: string; translation: string; pronunciation?: string; example?: string }[];
};

export function VocabularyCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<VocabularyInput>) {
  const speechCode = useSpeechCode();
  const { speak, speakingKey } = useSpeech();
  return (
    <CardFrame label="Vocabulary" submitted={submitted} result={result}>
      <View style={styles.grid}>
        {input.words.map((w, i) => (
          <View key={i} testID="vocab-item" style={styles.item}>
            <View style={styles.wordRow}>
              <Text style={styles.word}>{w.word}</Text>
              <SpeakerButton
                itemKey={String(i)}
                speakingKey={speakingKey}
                size={16}
                onPress={() => speak(w.tts_text || w.word, speechCode, String(i))}
              />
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
