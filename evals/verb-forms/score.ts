const TRAILING_PUNCTUATION = /[.,!?;:।॥"'’”)\]]+$/u

export function clean(form: string): string {
  return form.normalize('NFC').replace(/\s+/gu, '').replace(TRAILING_PUNCTUATION, '')
}

export function kannadaCanonical(form: string): string {
  return clean(form).replace(/ೆನು$/u, 'ೆ').replace(/([\u0C95-\u0CB9])ನು$/u, '$1')
}

// otherCellForms: accepted forms of other cells with the same lemma, tense and register.
// An answer that is exactly one of them is that other cell's answer, so a language's ending equivalence (Kannada -e/-enu and -a/-anu) does not apply.
export function scoreAnswer(
  answer: string,
  accepted: string[],
  otherCellForms: string[] = [],
  canonical: (form: string) => string = clean,
): boolean {
  const exact = clean(answer)
  if (exact === '') return false
  if (accepted.some(form => clean(form) === exact)) return true
  if (otherCellForms.some(form => clean(form) === exact)) return false
  const target = canonical(answer)
  return accepted.some(form => canonical(form) === target)
}
