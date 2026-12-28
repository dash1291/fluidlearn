import type { ExerciseComponentProps } from '@fluid/ui/types';
import { isSkipped } from '@fluid/ui/types';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, faded, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';
import { useCardVerdict } from './verdicts';

type Input = { words: string[]; correct_order: string[]; translation?: string };
type Result = { order: string[]; toolCallId?: string };

export function ArrangeCard({ input, submitted, result, toolCallId, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const verdict = useCardVerdict(toolCallId);
  const [available, setAvailable] = useState(() => [...input.words]);
  const [arranged, setArranged] = useState<string[]>([]);

  const add = (word: string, idx: number) => {
    if (submitted) return;
    setAvailable((prev) => prev.filter((_, i) => i !== idx));
    setArranged((prev) => [...prev, word]);
  };
  const remove = (word: string, idx: number) => {
    if (submitted) return;
    setArranged((prev) => prev.filter((_, i) => i !== idx));
    setAvailable((prev) => [...prev, word]);
  };

  const skipped = isSkipped(result);
  const shown = submitted ? (skipped ? [] : (result?.order ?? arranged)) : arranged;
  const chipStyle = submitted && verdict ? (verdict.correct ? styles.correct : styles.wrong) : styles.placed;
  const chipText = submitted && verdict ? (verdict.correct ? styles.correctText : styles.wrongText) : null;

  return (
    <CardFrame label="Arrange" submitted={submitted} result={result} verdict={verdict}>
      {input.translation ? <Text style={styles.hint}>{input.translation}</Text> : null}
      <View testID="drop-zone" style={styles.zone}>
        {shown.length === 0 && !submitted ? <Text style={styles.placeholder}>Tap words below to build the sentence</Text> : null}
        {shown.length === 0 && submitted && skipped ? <Text style={[styles.placeholder, { opacity: faded }]}>—</Text> : null}
        {shown.map((word, idx) => (
          <Pressable
            key={`${word}-${idx}`}
            testID={`placed-${idx}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitted }}
            disabled={submitted}
            onPress={() => remove(word, idx)}
            style={[styles.chip, chipStyle, submitted && !verdict && { opacity: faded }]}>
            <Text style={[styles.chipText, chipText]}>{word}</Text>
          </Pressable>
        ))}
      </View>
      {!submitted ? (
        <View style={styles.pool}>
          {available.map((word, idx) => (
            <Pressable
              key={`${word}-${idx}`}
              testID={`available-${idx}`}
              accessibilityRole="button"
              accessibilityLabel={word}
              onPress={() => add(word, idx)}
              style={[styles.chip, styles.available]}>
              <Text style={styles.chipText}>{word}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!submitted ? <Button label="Submit" onPress={() => onSubmit({ order: arranged, toolCallId })} disabled={arranged.length === 0} /> : null}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: typeScale.body, color: colors.textMuted },
  zone: {
    minHeight: 48,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radii.control,
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  placeholder: { fontSize: typeScale.body, color: colors.textMuted },
  pool: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: radii.control, borderWidth: 1, borderColor: 'transparent' },
  chipText: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  available: { backgroundColor: colors.card, borderColor: colors.border },
  placed: { backgroundColor: colors.accentTint, borderColor: colors.accent },
  correct: { backgroundColor: colors.correctBg },
  correctText: { color: colors.correct },
  wrong: { backgroundColor: colors.wrongBg },
  wrongText: { color: colors.wrong },
});
