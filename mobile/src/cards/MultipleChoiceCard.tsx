import type { ExerciseComponentProps } from '@fluid/ui/types';
import { isSkipped } from '@fluid/ui/types';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, faded, radii, spacing, typeScale, weights } from '@/theme/tokens';

import { CardFrame } from './CardFrame';
import { readMultipleChoiceOptions } from './multipleChoiceOptions';
import { type OptionState, optionState } from './optionState';
import { useCardVerdict } from './verdicts';

type Input = { question: string; options: unknown; correct_index: number; explanation?: string };
type Result = { selected_index: number; selected?: string; toolCallId?: string };

export const optionStyles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: spacing.optionMinHeight,
    paddingVertical: spacing.optionPaddingY,
    paddingHorizontal: spacing.optionPaddingX,
    borderRadius: radii.control,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentTint },
  correct: { borderColor: colors.correct, backgroundColor: colors.correctBg },
  wrong: { borderColor: colors.wrong, backgroundColor: colors.wrongBg },
  disabled: { opacity: faded },
});

export function optionStyle(state: OptionState) {
  return state === 'default' ? optionStyles.base : [optionStyles.base, optionStyles[state]];
}

export function MultipleChoiceCard({ input, submitted, toolCallId, result, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const verdict = useCardVerdict(toolCallId);
  const [selected, setSelected] = useState<number | null>(result?.selected_index ?? null);
  const options = readMultipleChoiceOptions(input.options);

  if (!options) {
    return (
      <CardFrame label="Multiple Choice" submitted={submitted} result={result}>
        <Text style={styles.question}>This card could not be shown</Text>
      </CardFrame>
    );
  }

  const skipped = isSkipped(result);
  const pick = (idx: number) => {
    if (submitted || selected !== null) return;
    setSelected(idx);
    onSubmit({ selected_index: idx, selected: options[idx], toolCallId });
  };

  return (
    <CardFrame
      label="Multiple Choice"
      submitted={submitted}
      result={result}
      verdict={verdict && { ...verdict, correctForm: verdict.correctForm || options[input.correct_index] }}>
      <Text style={styles.question}>{input.question}</Text>
      <View style={styles.list}>
        {options.map((opt, idx) => (
          <Pressable
            key={idx}
            testID={`option-${idx}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitted }}
            disabled={submitted}
            onPress={() => pick(idx)}
            style={optionStyle(
              optionState(idx, { submitted, skipped, selected, correctIndex: input.correct_index, tutorCorrect: verdict?.correct }),
            )}>
            <View testID={`option-letter-${idx}`} style={styles.letter}>
              <Text style={styles.letterText}>{String.fromCharCode(65 + idx)}</Text>
            </View>
            <Text style={styles.optionText}>{opt}</Text>
          </Pressable>
        ))}
      </View>
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: typeScale.body, fontWeight: weights.medium, color: colors.text },
  list: { gap: 8 },
  letter: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  letterText: { fontSize: typeScale.small, fontWeight: '700', color: colors.text },
  optionText: { flexShrink: 1, fontSize: typeScale.body, color: colors.text },
});
