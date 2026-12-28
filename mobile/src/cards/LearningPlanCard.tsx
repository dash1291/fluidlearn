import type { ExerciseComponentProps } from '@fluid/ui/types';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PlanRequest } from '@/api/plan';
import { colors, faded, radii, typeScale, weights } from '@/theme/tokens';
import { Button } from '@/ui/Button';

import { CardFrame } from './CardFrame';
import { usePlanActions } from './lessonContext';

type Input = {
  goal?: string;
  level?: string;
  isDefault?: boolean;
  goalOptionId?: string;
  levelOptionId?: string;
  timeAvailable?: string;
  register?: string;
  prioritySituations?: string[];
  exclusions?: string[];
  notes?: string;
  completedUnitId?: string;
  completedMilestoneId?: string;
  nextUnitId?: string;
  nextUnitDetail?: unknown;
  designFailed?: boolean;
};
type Result = { accepted?: boolean };

export function LearningPlanCard({ input, submitted, result, onSubmit, toolCallId }: ExerciseComponentProps<Input, Result>) {
  const { roadmapState, isLatestPlanCard, startRoadmap, storedPlan, unitPrep, requestUnit, retryRoadmap, reloadPlan } = usePlanActions();
  const accepted = result?.accepted === true;
  const isUpdate = typeof input.goal !== 'string';
  const plan = isUpdate ? null : storedPlan();

  const nextUnitId = isUpdate && !input.nextUnitDetail ? input.nextUnitId : undefined;
  const nextPrep = nextUnitId ? unitPrep(nextUnitId) : 'ready';
  const acknowledged = useRef(false);
  useEffect(() => {
    if (!isUpdate || submitted || acknowledged.current || nextPrep !== 'ready') return;
    acknowledged.current = true;
    onSubmit({ accepted: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextPrep]);

  const requested = useRef(false);
  useEffect(() => {
    if (!nextUnitId || submitted || requested.current || nextPrep === 'ready') return;
    requested.current = true;
    requestUnit(nextUnitId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const awaitingDesign = !isUpdate && !plan;
  const startsDesign = awaitingDesign && !submitted && roadmapState === 'none' && isLatestPlanCard(toolCallId);
  useEffect(() => {
    if (startsDesign) startRoadmap(requestOf(input));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsDesign]);

  if (input.designFailed) {
    return (
      <CardFrame label="Learning Plan" submitted={submitted} result={result}>
        <Text style={styles.body}>Plan design did not finish</Text>
        {!submitted ? <Button variant="secondary" label="Try again" onPress={() => retryRoadmap()} /> : null}
      </CardFrame>
    );
  }

  if (isUpdate) {
    return (
      <CardFrame label="Progress" submitted={submitted} result={result}>
        <Text style={styles.body}>
          ✓ {input.completedMilestoneId ? 'Milestone' : 'Unit'} complete
          {input.nextUnitId && nextPrep === 'ready' ? ' — next unit ready.' : '.'}
        </Text>
        {!submitted && nextPrep === 'preparing' ? <Text style={[styles.body, styles.faded]}>Preparing your next unit</Text> : null}
        {!submitted && nextPrep === 'failed' && nextUnitId ? (
          <Button variant="secondary" label="Try again" onPress={() => requestUnit(nextUnitId)} />
        ) : null}
      </CardFrame>
    );
  }

  if (!plan) {
    return (
      <CardFrame label="Learning Plan" title={input.goal} submitted={submitted} result={result}>
        {input.level ? <Text style={[styles.body, styles.faded]}>starting from: {input.level}</Text> : null}
        {roadmapState === 'designing' ? (
          <Text style={styles.body}>Your plan is being designed. This takes a few minutes. You can leave the app.</Text>
        ) : null}
        {roadmapState === 'failed' ? (
          <>
            <Text style={styles.body}>Plan design did not finish</Text>
            <Button variant="secondary" label="Try again" onPress={() => retryRoadmap(requestOf(input))} />
          </>
        ) : null}
        {roadmapState === 'error' && !submitted && isLatestPlanCard(toolCallId) ? (
          <>
            <Text style={styles.body}>Could not load your plan</Text>
            <Button variant="secondary" label="Try again" onPress={reloadPlan} />
          </>
        ) : null}
        {submitted && accepted ? <Text style={styles.label}>Learning plan accepted</Text> : null}
      </CardFrame>
    );
  }

  const unitCount = plan.milestones.reduce((n, m) => n + m.units.length, 0);
  const firstUnit = plan.milestones[0]?.units[0];
  const firstPrep = !firstUnit || firstUnit.detail ? 'ready' : unitPrep(firstUnit.id);

  return (
    <CardFrame label="Learning Plan" title={plan.goal} submitted={submitted} result={result}>
      <Text style={[styles.body, styles.faded]}>
        {plan.milestones.length} milestones, {unitCount} units
        {plan.level ? ` · starting from: ${plan.level}` : ''}
      </Text>
      <View style={styles.milestones}>
        {plan.milestones.map((m, index) => (
          <View key={m.id} testID={`milestone-${index}`} style={styles.milestone}>
            <Text style={styles.milestoneTitle}>
              {index + 1}. {m.title}
            </Text>
            {m.description ? <Text style={[styles.body, styles.faded, styles.description]}>{m.description}</Text> : null}
            <View style={styles.units}>
              {m.units.map((u) => (
                <Text key={u.id} style={[styles.body, styles.faded]}>
                  {`• ${u.title}`}
                </Text>
              ))}
            </View>
          </View>
        ))}
      </View>
      {!submitted && firstPrep === 'failed' && firstUnit ? (
        <Button variant="secondary" label="Try again" onPress={() => requestUnit(firstUnit.id)} />
      ) : null}
      {!submitted && firstPrep !== 'failed' ? (
        <Button
          label={firstPrep === 'ready' ? 'Start Learning' : 'Preparing your first unit'}
          disabled={firstPrep !== 'ready'}
          onPress={() => onSubmit({ accepted: true })}
        />
      ) : null}
      {accepted ? <Text style={styles.label}>Learning plan accepted</Text> : null}
    </CardFrame>
  );
}

function requestOf(input: Input): PlanRequest {
  return {
    goal: input.goal ?? '',
    isDefault: input.isDefault === true,
    level: input.level ?? '',
    ...(input.goalOptionId && input.levelOptionId ? { goalOptionId: input.goalOptionId, levelOptionId: input.levelOptionId } : {}),
    brief: {
      ...(input.timeAvailable ? { timeAvailable: input.timeAvailable } : {}),
      ...(input.register ? { register: input.register } : {}),
      ...(input.prioritySituations?.length ? { prioritySituations: input.prioritySituations } : {}),
      ...(input.exclusions?.length ? { exclusions: input.exclusions } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
    },
  };
}

const styles = StyleSheet.create({
  body: { fontSize: typeScale.body, color: colors.text },
  faded: { opacity: faded },
  label: { fontSize: typeScale.small, color: colors.textMuted },
  milestones: { gap: 8 },
  milestone: { paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radii.control },
  milestoneTitle: { fontSize: typeScale.body, fontWeight: weights.medium, color: colors.text },
  description: { marginTop: 2 },
  units: { marginTop: 8, gap: 2 },
});
