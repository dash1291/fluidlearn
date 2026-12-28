import type { ExerciseComponentProps } from '@fluid/ui/types';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSpeech } from '@/audio/usePlayer';
import { displayText } from '@/theme/fonts';
import { colors, radii, typeScale } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { SpeakerButton } from '@/ui/SpeakerButton';

import { CardFrame } from './CardFrame';
import { useLanguageName, useSpeechCode } from './lessonContext';

type Mode = 'listening' | 'production' | 'reading';
type Rating = 'again' | 'hard' | 'good' | 'easy';
type Input = { front: string; tts_text?: string; back: string; mode?: Mode; pronunciation?: string; context?: string };
type Result = { rating: Rating };

const RATINGS: { label: string; value: Rating }[] = [
  { label: 'Again', value: 'again' },
  { label: 'Hard', value: 'hard' },
  { label: 'Good', value: 'good' },
  { label: 'Easy', value: 'easy' },
];

export function FlashcardCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const languageName = useLanguageName();
  const speechCode = useSpeechCode();
  const { speak, speakingKey } = useSpeech();
  const speaker = (size: number) => (
    <SpeakerButton
      itemKey="front"
      speakingKey={speakingKey}
      size={size}
      onPress={() => speak(input.tts_text || input.front, speechCode, 'front')}
    />
  );
  const [flipped, setFlipped] = useState(false);
  const [chosen, setChosen] = useState<Rating | null>(null);
  const mode: Mode = input.mode ?? 'reading';

  const rate = (rating: Rating) => {
    setChosen(rating);
    onSubmit({ rating });
  };

  return (
    <CardFrame label="Flashcard" submitted={submitted} result={result}>
      <Pressable
        testID="flashcard-face"
        accessibilityRole="button"
        onPress={() => {
          if (!submitted) setFlipped((f) => !f);
        }}
        style={styles.face}>
        {!flipped ? (
          <View style={styles.side}>
            {mode === 'listening' ? (
              <>
                {speaker(32)}
                <Text style={styles.context}>Tap the card to reveal.</Text>
              </>
            ) : null}
            {mode === 'production' ? (
              <>
                <Text style={styles.word}>{input.back}</Text>
                <Text style={styles.context}>Say it in {languageName}</Text>
              </>
            ) : null}
            {mode === 'reading' ? (
              <View style={styles.row}>
                <Text style={styles.word}>{input.front}</Text>
                {speaker(18)}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.side}>
            {mode === 'reading' ? (
              <Text style={styles.word}>{input.back}</Text>
            ) : (
              <>
                <View style={styles.row}>
                  <Text style={styles.word}>{input.front}</Text>
                  {speaker(18)}
                </View>
                <Text style={styles.context}>{input.back}</Text>
              </>
            )}
            {input.pronunciation ? <Text style={styles.pronunciation}>{input.pronunciation}</Text> : null}
            {input.context ? <Text style={styles.context}>{input.context}</Text> : null}
          </View>
        )}
      </Pressable>
      {flipped && !submitted ? (
        <View style={styles.ratings}>
          {RATINGS.map((r) => (
            <View key={r.value} style={styles.rating}>
              <Button variant="secondary" label={r.label} onPress={() => rate(r.value)} />
            </View>
          ))}
        </View>
      ) : null}
      {submitted && chosen ? <Text style={styles.rated}>Rated: {chosen}</Text> : null}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  face: { minHeight: 120, backgroundColor: colors.surface, borderRadius: radii.control, alignItems: 'center', justifyContent: 'center', padding: 20 },
  side: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  word: { ...displayText, fontSize: typeScale.title, color: colors.text, textAlign: 'center' },
  context: { fontSize: typeScale.body, color: colors.textMuted, textAlign: 'center' },
  pronunciation: { fontSize: typeScale.small, fontStyle: 'italic', color: colors.textMuted },
  ratings: { flexDirection: 'row', gap: 8 },
  rating: { flex: 1 },
  rated: { fontSize: typeScale.small, color: colors.textMuted },
});
