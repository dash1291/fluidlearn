import { clean, kannadaCanonical } from './score'

export interface LanguageSettings {
  name: string
  dir: string
  dataFile: string
  splitFile?: string
  registers: ('spoken' | 'written')[]
  wrongAnswer: string
  canonical: (form: string) => string
}

export const LANGUAGES: Record<string, LanguageSettings> = {
  kannada: {
    name: 'Kannada',
    dir: '../kannada',
    dataFile: 'verb-forms-v0.json',
    splitFile: 'split.json',
    registers: ['spoken', 'written'],
    wrongAnswer: 'ಅಅಅ',
    canonical: kannadaCanonical,
  },
  tamil: {
    name: 'Tamil',
    dir: '../tamil',
    dataFile: 'written-forms-v1.json',
    registers: ['written'],
    wrongAnswer: 'அஅஅ',
    canonical: clean,
  },
}
