export interface VerbForm {
  lemma: string
  headword?: string
  gloss: string
  tense: string
  person: string
  person_detail: string
  register: 'spoken' | 'written'
  native: string[]
}
