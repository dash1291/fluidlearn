import { KANNADA_WRITTEN_RULES_AND_EXAMPLES } from './kannada-rules'

const REFERENCES: Record<string, string> = {
  kannada: KANNADA_WRITTEN_RULES_AND_EXAMPLES,
}

export function verbReferenceFor(language: string): string | undefined {
  return Object.hasOwn(REFERENCES, language) ? REFERENCES[language] : undefined
}
