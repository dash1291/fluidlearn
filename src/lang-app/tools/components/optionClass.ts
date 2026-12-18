export function optionClass(
  idx: number,
  state: { submitted: boolean; skipped: boolean; selected: number | null; correctIndex: number; tutorCorrect?: boolean },
): string {
  const { submitted, skipped, selected, correctIndex, tutorCorrect } = state
  if (!submitted) return selected === idx ? 'option-selected' : 'option-default'
  if (skipped) return 'option-default option-disabled'
  if (tutorCorrect !== undefined) {
    if (idx === selected) return tutorCorrect ? 'option-correct' : 'option-wrong'
    if (!tutorCorrect && idx === correctIndex) return 'option-correct'
    return 'option-default option-disabled'
  }
  return idx === selected ? 'option-selected' : 'option-default option-disabled'
}
