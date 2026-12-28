import { fireEvent, render, screen } from '@testing-library/react-native';

import { idlePlanActions, type PlanDesignActions } from '@/agent/usePlanDesign';
import { LearningPlanCard } from '@/cards/LearningPlanCard';
import { LessonProvider } from '@/cards/lessonContext';
import { colors, faded } from '@/theme/tokens';

const request = {
  goal: 'Talk to family',
  isDefault: false,
  level: 'complete beginner',
  brief: { notes: 'n', prioritySituations: ['dinner'] },
};
const planInput = { ...request, timeAvailable: undefined, notes: 'n', prioritySituations: ['dinner'], exclusions: [] };

const stored = (withDetail: boolean) => ({
  goal: 'Talk to family',
  level: 'complete beginner',
  milestones: [
    { id: 'm1', title: 'Greetings', description: 'Say hi', units: [{ id: 'u1', title: 'Hello', ...(withDetail ? { detail: {} } : {}) }, { id: 'u2', title: 'Names' }] },
    { id: 'm2', title: 'Food', description: '', units: [{ id: 'u3', title: 'Ordering' }] },
  ],
});

function actions(over: Partial<PlanDesignActions> = {}): PlanDesignActions {
  return {
    ...idlePlanActions,
    startRoadmap: jest.fn(),
    requestUnit: jest.fn(),
    retryRoadmap: jest.fn(),
    reloadPlan: jest.fn(),
    ...over,
  };
}

function card(plan: PlanDesignActions, props: Partial<React.ComponentProps<typeof LearningPlanCard>> = {}) {
  return (
    <LessonProvider value={{ plan }}>
      <LearningPlanCard input={planInput} submitted={false} toolCallId="p1" onSubmit={jest.fn()} {...props} />
    </LessonProvider>
  );
}

describe('LearningPlanCard plan variant', () => {
  it('renders the stored plan: label, goal, counts line, a box per milestone with its units', async () => {
    await render(card(actions({ storedPlan: () => stored(true) as never })));
    expect(screen.getByText('Learning Plan')).toBeTruthy();
    expect(screen.getByText('Talk to family')).toHaveStyle({ fontWeight: '600' });
    expect(screen.getByText('2 milestones, 3 units · starting from: complete beginner')).toHaveStyle({ fontSize: 15, opacity: faded });
    expect(screen.getByText('1. Greetings')).toBeTruthy();
    expect(screen.getByText('2. Food')).toBeTruthy();
    expect(screen.getByText('Say hi')).toHaveStyle({ opacity: faded });
    expect(screen.getByText('• Names')).toBeTruthy();
    expect(screen.getByTestId('milestone-0')).toHaveStyle({ borderWidth: 1, borderColor: colors.border, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 12 });
  });

  it('Start Learning is enabled when the first unit has detail and submits { accepted: true }', async () => {
    const onSubmit = jest.fn();
    await render(card(actions({ storedPlan: () => stored(true) as never }), { onSubmit }));
    const start = screen.getByRole('button', { name: 'Start Learning' });
    expect(start).toBeEnabled();
    await fireEvent.press(start);
    expect(onSubmit).toHaveBeenCalledWith({ accepted: true });
  });

  it('shows a disabled "Preparing your first unit" while the unit has no detail', async () => {
    await render(card(actions({ storedPlan: () => stored(false) as never, unitPrep: () => 'preparing' })));
    expect(screen.getByRole('button', { name: 'Preparing your first unit' })).toBeDisabled();
    expect(screen.queryByText('Start Learning')).toBeNull();
  });

  it('offers Try again when the first unit failed, requesting that unit', async () => {
    const a = actions({ storedPlan: () => stored(false) as never, unitPrep: () => 'failed' });
    await render(card(a));
    await fireEvent.press(screen.getByText('Try again'));
    expect(a.requestUnit).toHaveBeenCalledWith('u1');
    expect(screen.queryByText('Start Learning')).toBeNull();
  });

  it('submitted: no button, accepted label, completed frame', async () => {
    await render(card(actions({ storedPlan: () => stored(true) as never }), { submitted: true, result: { accepted: true } }));
    expect(screen.queryByText('Start Learning')).toBeNull();
    expect(screen.getByText('Learning plan accepted')).toHaveStyle({ fontSize: 13, color: colors.textMuted });
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });

  it('skipped: completed frame, no label, no button', async () => {
    await render(card(actions({ storedPlan: () => stored(true) as never }), { submitted: true, result: { skipped: true } as never }));
    expect(screen.queryByText('Learning plan accepted')).toBeNull();
    expect(screen.queryByText('Start Learning')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });
});

describe('LearningPlanCard before a plan exists', () => {
  it('shows the goal and level and starts the design once for the latest card', async () => {
    const a = actions({ roadmapState: 'none', isLatestPlanCard: () => true });
    const view = await render(card(a));
    expect(screen.getByText('Talk to family')).toBeTruthy();
    expect(screen.getByText('starting from: complete beginner')).toBeTruthy();
    expect(a.startRoadmap).toHaveBeenCalledTimes(1);
    expect(a.startRoadmap).toHaveBeenCalledWith({
      goal: 'Talk to family',
      isDefault: false,
      level: 'complete beginner',
      brief: { notes: 'n', prioritySituations: ['dinner'] },
    });
    await view.rerender(card(a));
    expect(a.startRoadmap).toHaveBeenCalledTimes(1);
  });

  it('does not start a design for an older card', async () => {
    const a = actions({ roadmapState: 'none', isLatestPlanCard: () => false });
    await render(card(a));
    expect(a.startRoadmap).not.toHaveBeenCalled();
  });

  it('passes the option ids with the request when both are present', async () => {
    const a = actions({ roadmapState: 'none', isLatestPlanCard: () => true });
    await render(card(a, { input: { ...planInput, goalOptionId: 'g', levelOptionId: 'l' } }));
    expect(a.startRoadmap).toHaveBeenCalledWith(expect.objectContaining({ goalOptionId: 'g', levelOptionId: 'l' }));
  });

  it('designing: the waiting text', async () => {
    await render(card(actions({ roadmapState: 'designing' })));
    expect(screen.getByText('Your plan is being designed. This takes a few minutes. You can leave the app.')).toBeTruthy();
  });

  it('failed: the failure text and Try again, retrying with the request', async () => {
    const a = actions({ roadmapState: 'failed' });
    await render(card(a));
    expect(screen.getByText('Plan design did not finish')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(a.retryRoadmap).toHaveBeenCalledWith(expect.objectContaining({ goal: 'Talk to family' }));
  });

  it('error on the latest unsubmitted card: could not load, Try again reloads', async () => {
    const a = actions({ roadmapState: 'error', isLatestPlanCard: () => true });
    await render(card(a));
    expect(screen.getByText('Could not load your plan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(a.reloadPlan).toHaveBeenCalled();
  });

  it('submitted and accepted shows the accepted label', async () => {
    await render(card(actions({ roadmapState: 'roadmap' }), { submitted: true, result: { accepted: true } }));
    expect(screen.getByText('Learning plan accepted')).toBeTruthy();
  });
});

describe('LearningPlanCard update variant', () => {
  const update = { completedUnitId: 'u1' };

  it('shows Progress and auto-submits { accepted: true } once when the next unit is ready', async () => {
    const onSubmit = jest.fn();
    const a = actions();
    const view = await render(card(a, { input: update, onSubmit }));
    expect(screen.getByText('Progress')).toBeTruthy();
    expect(screen.getByText('✓ Unit complete.')).toBeTruthy();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ accepted: true });
    await view.rerender(card(a, { input: update, onSubmit }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(a.requestUnit).not.toHaveBeenCalled();
  });

  it('says Milestone complete and next unit ready when a next unit is named and ready', async () => {
    await render(card(actions(), { input: { completedMilestoneId: 'm1', nextUnitId: 'u2', nextUnitDetail: {} } }));
    expect(screen.getByText('✓ Milestone complete — next unit ready.')).toBeTruthy();
  });

  it('waits while the next unit is preparing: requests it once on mount and does not submit', async () => {
    const onSubmit = jest.fn();
    const a = actions({ unitPrep: () => 'preparing' });
    const input = { ...update, nextUnitId: 'u2' };
    const view = await render(card(a, { input, onSubmit }));
    expect(screen.getByText('Preparing your next unit')).toHaveStyle({ opacity: faded });
    expect(screen.getByText('✓ Unit complete.')).toBeTruthy();
    expect(a.requestUnit).toHaveBeenCalledTimes(1);
    expect(a.requestUnit).toHaveBeenCalledWith('u2');
    expect(onSubmit).not.toHaveBeenCalled();
    await view.rerender(card({ ...a, unitPrep: () => 'ready' }, { input, onSubmit }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByText('✓ Unit complete — next unit ready.')).toBeTruthy();
    expect(a.requestUnit).toHaveBeenCalledTimes(1);
  });

  it('offers Try again when the next unit failed', async () => {
    const a = actions({ unitPrep: () => 'failed' });
    await render(card(a, { input: { ...update, nextUnitId: 'u2' } }));
    await fireEvent.press(screen.getByText('Try again'));
    expect(a.requestUnit).toHaveBeenLastCalledWith('u2');
  });

  it('submitted: no waiting text and the completed frame; skipped has no auto-submit', async () => {
    const onSubmit = jest.fn();
    await render(card(actions({ unitPrep: () => 'preparing' }), { input: { ...update, nextUnitId: 'u2' }, submitted: true, result: { skipped: true } as never, onSubmit }));
    expect(screen.queryByText('Preparing your next unit')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('LearningPlanCard design failed', () => {
  it('shows the failure text and Try again', async () => {
    const a = actions();
    await render(card(a, { input: { ...planInput, designFailed: true } }));
    expect(screen.getByText('Plan design did not finish')).toBeTruthy();
    await fireEvent.press(screen.getByText('Try again'));
    expect(a.retryRoadmap).toHaveBeenCalledWith();
  });
});
