import type { ExerciseComponentProps } from '@fluid/ui/types';
import { isSkipped } from '@fluid/ui/types';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';
import { useLanguageName } from './lessonContext';
import { useCardVerdict } from './verdicts';

type Input = { prompt: string; direction: 'to_target' | 'to_native'; correct_answer: string; acceptable_answers?: string[] };
type Result = { answer: string; toolCallId?: string };

export function TranslationCard({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const verdict = useCardVerdict(toolCallId);
  const languageName = useLanguageName();
  const [answer, setAnswer] = useState(result?.answer ?? '');
  const [focused, setFocused] = useState(false);
  const skipped = isSkipped(result);
  const toTarget = input.direction === 'to_target';

  const submit = () => {
    if (!answer.trim()) return;
    onSubmit({ answer: answer.trim(), toolCallId });
  };

  const boxStyle = verdict ? (verdict.correct ? styles.correct : styles.wrong) : styles.plain;

  return (
    <CardFrame label="Translation" submitted={submitted} result={result} verdict={verdict}>
      <Text style={styles.direction}>{toTarget ? `Translate to ${languageName}` : 'Translate to English'}</Text>
      <Text style={[styles.prompt, toTarget && styles.gloss]}>{input.prompt}</Text>
      {!submitted ? (
        <TextInput
          style={[styles.input, focused && styles.inputFocused]}
          value={answer}
          onChangeText={setAnswer}
          onSubmitEditing={submit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Type your translation..."
          placeholderTextColor={colors.textMuted}
          multiline
          numberOfLines={2}
          submitBehavior="submit"
          textAlignVertical="top"
        />
      ) : (
        <View testID="translation-result" style={[styles.box, skipped ? styles.skipped : boxStyle]}>
          <Text style={[styles.boxText, skipped ? styles.skippedText : verdict ? (verdict.correct ? styles.correctText : styles.wrongText) : null]}>
            {skipped ? '—' : (result?.answer ?? answer)}
          </Text>
        </View>
      )}
      {!submitted ? <Button label="Submit" onPress={submit} disabled={!answer.trim()} /> : null}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  direction: { fontSize: typeScale.body, color: colors.textMuted },
  prompt: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  gloss: { fontSize: typeScale.body, fontWeight: weights.regular, color: colors.textMuted },
  input: {
    minHeight: 72,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.control,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputFocused: { borderColor: colors.accent },
  box: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: radii.control, borderWidth: 1.5 },
  boxText: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  correct: { backgroundColor: colors.correctBg, borderColor: colors.correct },
  correctText: { color: colors.correct },
  wrong: { backgroundColor: colors.wrongBg, borderColor: colors.wrong },
  wrongText: { color: colors.wrong },
  plain: { borderColor: colors.text },
  skipped: { borderColor: colors.border },
  skippedText: { color: colors.textMuted },
});
