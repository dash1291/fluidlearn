import type { ExerciseComponentProps } from '@fluid/ui/types';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';

type LessonInput = {
  title: string;
  content: string;
  examples?: { native: string; translation: string }[];
};

export function LessonCard({ input, submitted, result, onSubmit }: ExerciseComponentProps<LessonInput>) {
  const paragraphs = input.content.split('\n').filter(Boolean);

  return (
    <CardFrame label="Lesson" title={input.title} displayTitle submitted={submitted} result={result} accentEdge>
      <View style={styles.content}>
        {paragraphs.map((p, i) => (
          <Text key={i} style={styles.paragraph}>
            {p}
          </Text>
        ))}
      </View>
      {input.examples && input.examples.length > 0 ? (
        <View testID="lesson-examples" style={styles.examples}>
          {input.examples.map((ex, i) => (
            <View key={i} style={styles.example}>
              <Text style={styles.native}>{ex.native}</Text>
              <Text style={styles.translation}>{ex.translation}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {submitted ? (
        <Text style={styles.submitted}>Noted</Text>
      ) : (
        <Button label="Got it" onPress={() => onSubmit({ acknowledged: true })} />
      )}
    </CardFrame>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8 },
  paragraph: { fontSize: typeScale.body, color: colors.text },
  examples: { gap: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.messageGap },
  example: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 4 },
  native: { fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  translation: { fontSize: typeScale.body, color: colors.textMuted },
  submitted: { fontSize: typeScale.small, color: colors.textMuted },
});
