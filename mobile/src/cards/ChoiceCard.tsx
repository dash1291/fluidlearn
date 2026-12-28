import type { ExerciseComponentProps } from '@fluid/ui/types';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, typeScale, weights } from '@/theme/tokens';

import { CardFrame } from './CardFrame';
import { optionStyle } from './MultipleChoiceCard';

type Input = { question: string; options: { label: string; description?: string }[] };
type Result = { choice: string };

export function ChoiceCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<Input, Result>) {
  const [selected, setSelected] = useState<string | null>(result?.choice ?? null);

  const pick = (label: string) => {
    if (submitted || selected !== null) return;
    setSelected(label);
    onSubmit({ choice: label });
  };

  if (submitted && selected) {
    return (
      <View testID="choice-chip" style={styles.chip}>
        <Text style={styles.chipText}>You chose: {selected}</Text>
      </View>
    );
  }

  return (
    <CardFrame label="Question" submitted={submitted} result={result}>
      <Text style={styles.question}>{input.question}</Text>
      <View style={styles.list}>
        {input.options.map((opt, idx) => (
          <Pressable
            key={opt.label}
            testID={`choice-option-${idx}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitted }}
            disabled={submitted}
            onPress={() => pick(opt.label)}
            style={optionStyle(submitted ? 'disabled' : 'default')}>
            <View style={styles.optionBody}>
              <Text style={styles.optionText}>{opt.label}</Text>
              {opt.description ? <Text style={styles.description}>{opt.description}</Text> : null}
            </View>
          </Pressable>
        ))}
      </View>
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12, borderRadius: radii.control, backgroundColor: colors.completed },
  chipText: { fontSize: typeScale.small, fontWeight: weights.semibold, color: colors.text },
  question: { fontSize: typeScale.body, fontWeight: weights.medium, color: colors.text },
  list: { gap: 8 },
  optionBody: { flexShrink: 1 },
  optionText: { fontSize: typeScale.body, color: colors.text },
  description: { fontSize: typeScale.small, color: colors.textMuted, marginTop: 2 },
});
