export type OptionState = 'default' | 'selected' | 'correct' | 'wrong' | 'disabled';

type Context = { submitted: boolean; skipped: boolean; selected: number | null; correctIndex: number; tutorCorrect?: boolean };

// Same decisions as the website's optionClass (src/lang-app/tools/components/optionClass.ts); a test compares them.
export function optionState(idx: number, state: Context): OptionState {
  const { submitted, skipped, selected, correctIndex, tutorCorrect } = state;
  if (!submitted) return selected === idx ? 'selected' : 'default';
  if (skipped) return 'disabled';
  if (tutorCorrect !== undefined) {
    if (idx === selected) return tutorCorrect ? 'correct' : 'wrong';
    if (!tutorCorrect && idx === correctIndex) return 'correct';
    return 'disabled';
  }
  return idx === selected ? 'selected' : 'disabled';
}
