import verbForms from '../../../evals/kannada/verb-forms-v0.json'

export interface VerbForm {
  lemma: string
  gloss: string
  tense: string
  person: string
  person_detail: string
  register: 'spoken' | 'written'
  native: string[]
}

export const KANNADA_VERB_FORMS = verbForms as unknown as VerbForm[]

export const KANNADA_LEMMAS: string[] = [...new Set(KANNADA_VERB_FORMS.map(f => f.lemma))]

export function renderKannadaVerbTable(lemmas: string[]): string {
  const blocks: string[] = []
  for (const lemma of lemmas) {
    const cells = KANNADA_VERB_FORMS.filter(f => f.lemma === lemma)
    if (cells.length === 0) continue
    const lines = [`${lemma} (${cells[0].gloss})`]
    for (const register of ['spoken', 'written'] as const) {
      const byTense = new Map<string, string[]>()
      for (const f of cells.filter(c => c.register === register)) {
        const list = byTense.get(f.tense) ?? []
        list.push(`${f.person_detail}=${f.native.join('/')}`)
        byTense.set(f.tense, list)
      }
      for (const [tense, forms] of byTense) lines.push(`  ${register} ${tense}: ${forms.join(', ')}`)
    }
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n')
}
