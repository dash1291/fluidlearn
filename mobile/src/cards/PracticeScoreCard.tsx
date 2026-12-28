import type { ExerciseComponentProps } from '@fluid/ui/types';
import { Link } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { displayText } from '@/theme/fonts';
import { colors, elevation, radii, spacing, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { usePracticeSession } from './practiceContext';
import type { PracticeSummaryData } from './practiceSummary';
import { ScoreHistory } from './ScoreHistory';

export function PracticeScoreCard({ input }: ExerciseComponentProps<PracticeSummaryData>) {
  const { language, sessionId } = usePracticeSession();
  const [again] = useState(() => Date.now());
  const base = `/learn/${language ?? ''}` as `/learn/${string}`;

  const causeFor = (itemId: string) => {
    const area = input.areas.find((a) => a.misses.some((m) => m.testedItemId === itemId));
    return area && area.causeItemId !== itemId ? area.label : null;
  };

  return (
    <View testID="score-card" style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.label}>Practice score</Text>
        <Text style={styles.total}>
          <Text testID="score-number" style={[styles.totalNumber, displayText]}>{input.score}</Text>
          <Text style={styles.totalRest}> of {input.size} right</Text>
        </Text>
      </View>

      <View style={styles.list}>
        {input.results.map((r, i) => {
          const cause = r.correct ? null : causeFor(r.itemId);
          return (
            <View key={r.itemId} testID="score-row" style={styles.row}>
              <View style={styles.rowMain}>
                <Text style={styles.n}>{i + 1}</Text>
                <Text testID={`item-${i}`} style={styles.item}>
                  <Text style={styles.strong}>{r.label}</Text>
                  {r.correct ? `: ${r.answer}` : ''}
                </Text>
                <View testID={`pill-${i}`} style={[styles.pill, r.correct ? styles.right : styles.wrong]}>
                  {r.correct ? (
                    <Check size={13} strokeWidth={1.75} color={colors.correct} />
                  ) : (
                    <X size={13} strokeWidth={1.75} color={colors.wrong} />
                  )}
                  <Text style={[styles.pillText, { color: r.correct ? colors.correct : colors.wrong }]}>
                    {r.correct ? 'Correct' : 'Not quite'}
                  </Text>
                </View>
              </View>
              {r.correct ? null : (
                <Text testID={`score-sub-${i}`} style={styles.sub}>
                  {`You wrote ${r.answer}. Correct: ${r.correctForm}.`}
                  {r.correction ? ` ${r.correction}` : ''}
                  {cause ? ` Miss came from ${cause}.` : ''}
                </Text>
              )}
            </View>
          );
        })}
      </View>

      <ScoreHistory summary={input} />

      {input.areas.length > 0 ? (
        <View style={styles.areas}>
          <Text style={styles.label}>Areas to work on</Text>
          {input.areas.map((a, i) => (
            <Text key={a.causeItemId} testID={`area-${i}`} style={styles.areaText}>
              <Text style={styles.strong}>{a.label}.</Text>
              {` ${a.misses.map((m) => `${m.missNote} You wrote ${m.answer}; correct is ${m.correctForm}.`).join(' ')}`}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        {input.areas.length > 0 && sessionId ? (
          <Link href={`${base}?practiceSession=${sessionId}`} asChild>
            <Button label="Work on these in Learn" />
          </Link>
        ) : null}
        <Link href={`${base}/practice?again=${again}`} asChild>
          <Button variant="secondary" label="Practice again" />
        </Link>
        <Link href={base} asChild>
          <Button variant="secondary" label="Back to the lesson" />
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 520,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.card,
    padding: spacing.cardPadding,
    gap: spacing.cardPaddingCompact,
    ...elevation,
  },
  header: { gap: 4 },
  label: {
    fontSize: typeScale.small,
    fontWeight: weights.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.08 * typeScale.small,
    color: colors.textMuted,
  },
  total: { color: colors.text },
  totalNumber: { fontSize: typeScale.title, color: colors.text },
  totalRest: { fontSize: typeScale.body, color: colors.textMuted },
  list: { gap: 10 },
  row: { gap: 4 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  n: { width: 18, fontSize: typeScale.small, color: colors.textMuted },
  item: { flex: 1, fontSize: typeScale.body, color: colors.text },
  strong: { fontWeight: weights.semibold },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: radii.control,
  },
  right: { backgroundColor: colors.correctBg },
  wrong: { backgroundColor: colors.wrongBg },
  pillText: { fontSize: typeScale.small, fontWeight: weights.semibold },
  sub: { marginLeft: 26, fontSize: typeScale.small, color: colors.textMuted },
  areas: { gap: 6 },
  areaText: { fontSize: typeScale.body, color: colors.text },
  actions: { gap: 8 },
});
