import type { ExerciseComponentProps } from '@fluid/ui/types';
import { isSkipped } from '@fluid/ui/types';
import { Mic } from 'lucide-react-native';
import { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { transcribe } from '@/api/speech';
import { useSpeech } from '@/audio/usePlayer';
import { useRecorder } from '@/audio/useRecorder';
import { colors, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { SpeakerButton } from '@/ui/SpeakerButton';
import { usePulse } from '@/ui/usePulse';

import { CardFrame } from './CardFrame';
import { useAccessTokenGetter, useSpeechCode } from './lessonContext';

type Input = { word: string; tts_text?: string; pronunciation?: string; translation?: string };
type Result = { spoken: string };

const RECORD_SECONDS = 3;

export function PronunciationCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const speechCode = useSpeechCode();
  const getAccessToken = useAccessTokenGetter();
  const { speak, speakingKey } = useSpeech();
  const recorder = useRecorder();
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listening = recorder.state === 'recording';
  const pulse = usePulse(listening);
  const skipped = isSkipped(result);

  const sayIt = async () => {
    setError(null);
    const uri = await recorder.record(RECORD_SECONDS);
    if (!uri) return;
    setTranscribing(true);
    const outcome = await transcribe(uri, speechCode, getAccessToken);
    setTranscribing(false);
    if ('error' in outcome) setError(outcome.error);
    else onSubmit({ spoken: outcome.spoken });
  };

  const busy = listening || transcribing;
  const shownError = error ?? recorder.error;

  return (
    <CardFrame label="Pronunciation" submitted={submitted} result={result}>
      <View style={styles.wordRow}>
        <Text style={styles.word}>{input.word}</Text>
        <SpeakerButton
          itemKey="word"
          speakingKey={speakingKey}
          onPress={() => speak(input.tts_text || input.word, speechCode, 'word')}
        />
      </View>
      {input.pronunciation ? <Text style={styles.pronunciation}>{input.pronunciation}</Text> : null}
      {input.translation ? <Text style={styles.translation}>{input.translation}</Text> : null}
      {!submitted ? (
        <>
          <Button
            label={listening ? 'Listening...' : transcribing ? 'Transcribing...' : 'Say it'}
            disabled={busy}
            onPress={() => void sayIt()}
            icon={
              <Animated.View testID="mic-icon" style={{ opacity: pulse }}>
                <Mic size={16} strokeWidth={1.75} color={listening ? colors.wrong : colors.onAccent} />
              </Animated.View>
            }
          />
          {shownError ? <Text style={styles.error}>{shownError}</Text> : null}
        </>
      ) : (
        <View testID="pronunciation-result" style={[styles.box, skipped ? styles.skipped : styles.spoken]}>
          <Text style={[styles.boxText, skipped && styles.skippedText]}>
            {skipped ? '—' : `You said: ${result?.spoken}`}
          </Text>
        </View>
      )}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  wordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  word: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  pronunciation: { fontSize: typeScale.small, fontStyle: 'italic', color: colors.textMuted, textAlign: 'center' },
  translation: { fontSize: typeScale.body, color: colors.textMuted, textAlign: 'center' },
  error: { fontSize: typeScale.body, color: colors.wrong },
  box: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radii.control, borderWidth: 1.5 },
  boxText: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  spoken: { borderColor: colors.text },
  skipped: { borderColor: colors.border },
  skippedText: { color: colors.textMuted },
});
