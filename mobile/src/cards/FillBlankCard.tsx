import type { ExerciseComponentProps } from '@fluid/ui/types';
import { isSkipped } from '@fluid/ui/types';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';
import { useCardVerdict } from './verdicts';

type Input = { sentence_template: string; correct_answer: string; answer_meaning?: string; translation?: string };
type Result = { answer: string; toolCallId?: string };

export function FillBlankCard({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const verdict = useCardVerdict(toolCallId);
  const [answer, setAnswer] = useState(result?.answer ?? '');
  const [focused, setFocused] = useState(false);
  const parts = input.sentence_template.split('___');
  const skipped = isSkipped(result);

  const submit = () => {
    if (!answer.trim()) return;
    onSubmit({ answer: answer.trim(), toolCallId });
  };

  const markStyle =
    verdict?.correct === true ? styles.correct : verdict?.correct === false ? styles.wrong : styles.submittedPlain;

  return (
    <CardFrame label="Fill in the Blank" submitted={submitted} result={result} verdict={verdict}>
      <View style={styles.sentence}>
        <Text style={styles.part}>{parts[0]}</Text>
        {submitted ? (
          skipped ? (
            <Text style={[styles.part, styles.skipped]}>___</Text>
          ) : (
            <Text style={[styles.part, markStyle]}>{result?.answer ?? answer}</Text>
          )
        ) : (
          <TextInput
            testID="blank-input"
            style={[styles.input, focused && styles.inputFocused]}
            value={answer}
            onChangeText={setAnswer}
            onSubmitEditing={submit}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
          />
        )}
        <Text style={styles.part}>{parts[1]}</Text>
      </View>
      {input.translation ? <Text style={styles.hint}>{input.translation}</Text> : null}
      {!submitted ? <Button label="Submit" onPress={submit} disabled={!answer.trim()} /> : null}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  part: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  input: {
    width: 120,
    minWidth: 80,
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    fontSize: typeScale.large,
    fontWeight: weights.semibold,
    color: colors.text,
  },
  inputFocused: { borderBottomColor: colors.accent },
  correct: {
    color: colors.correct,
    backgroundColor: colors.correctBg,
    borderBottomWidth: 2,
    borderBottomColor: colors.correct,
    borderRadius: radii.control,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  wrong: {
    color: colors.wrong,
    backgroundColor: colors.wrongBg,
    borderBottomWidth: 2,
    borderBottomColor: colors.wrong,
    borderRadius: radii.control,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  submittedPlain: { borderBottomWidth: 2, borderBottomColor: colors.text, paddingVertical: 2, paddingHorizontal: 4 },
  skipped: { color: colors.textMuted, borderBottomWidth: 2, borderBottomColor: colors.border, paddingVertical: 2, paddingHorizontal: 4 },
  hint: { fontSize: typeScale.body, color: colors.textMuted },
});
