import { TAMIL_IRREGULAR, type TamilIrregular } from '../../src/lang-app/reference/tamil-irregular'

const VIRAMA = '்'
const FRONT_SIGNS = 'ிீெேை'
const SIGN: Record<string, string> = { அ: '', ஆ: 'ா', இ: 'ி', ஈ: 'ீ', உ: 'ு', ஊ: 'ூ', எ: 'ெ', ஏ: 'ே', ஐ: 'ை', ஒ: 'ொ', ஓ: 'ோ', ஔ: 'ௌ' }
const NASAL_OR_LATERAL = 'ஙஞணநமனலள'

export const PERSONS = ['1sg', '2sg', '3sg_masc', '3sg_fem', '3sg_honorific', '3sg_neuter', '1pl', '2pl_polite', '3pl_epicene', '3pl_neuter'] as const
export type Person = (typeof PERSONS)[number]

const ENDINGS = ['ஏன்', 'ஆய்', 'ஆன்', 'ஆள்', 'ஆர்', 'அது', 'ஓம்', 'ஈர்கள்', 'ஆர்கள்', 'அன']
const PAST3_ENDINGS = ['னேன்', 'னாய்', 'னான்', 'னாள்', 'னார்', 'யது', 'னோம்', 'னீர்கள்', 'னார்கள்', 'ன']
const NEG_FUTURE_ENDINGS = ['மாட்டேன்', 'மாட்டாய்', 'மாட்டான்', 'மாட்டாள்', 'மாட்டார்', 'ஆது', 'மாட்டோம்', 'மாட்டீர்கள்', 'மாட்டார்கள்', 'ஆ']

export function join(base: string, suffix: string): string {
  const sign = SIGN[suffix[0]]
  return sign === undefined ? base + suffix : base + sign + suffix.slice(1)
}

function lastLetter(s: string): string {
  return s.endsWith(VIRAMA) ? s[s.length - 2] : s[s.length - 1]
}

function infinitive(lemma: string, cls: number): string {
  if (cls >= 6) return lemma + 'க்க'
  if (lemma.endsWith('ு')) return lemma.slice(0, -1)
  if (lemma.endsWith(VIRAMA)) {
    const c = lemma[lemma.length - 2]
    return NASAL_OR_LATERAL.includes(c) ? lemma + c : lemma.slice(0, -1)
  }
  const last = lemma[lemma.length - 1]
  return lemma + (FRONT_SIGNS.includes(last) ? 'ய' : 'வ')
}

function pastBase(lemma: string, cls: number, ap: string): string {
  switch (cls) {
    case 1:
      if (lemma.endsWith('ல்')) return lemma.slice(0, -2) + 'ன்ற'
      if (lemma.endsWith('ள்')) return lemma.slice(0, -2) + 'ண்ட'
      return lemma + 'த'
    case 2:
    case 7:
      return lemma + 'ந்த'
    case 3:
      return ap + 'ய'
    case 4: {
      const stem = lemma.endsWith('ு') ? lemma.slice(0, -1) : lemma
      return stem + VIRAMA + lastLetter(stem + VIRAMA)
    }
    case 5:
      return lemma + 'ட'
    default:
      return lemma + 'த்த'
  }
}

function gerundBase(lemma: string, cls: number): string {
  if (cls >= 6) return lemma + 'த்தல்'
  if (lemma.endsWith('ல்')) return lemma.slice(0, -2) + 'ன்றல்'
  if (lemma.endsWith('ள்')) return lemma.slice(0, -2) + 'ண்டல்'
  return lemma + 'தல்'
}

function imperativePolite(lemma: string, cls: number, inf: string): string {
  if (cls <= 4) return join(inf, 'உங்கள்')
  if (lemma.endsWith('ு')) return lemma + 'ங்கள்'
  if (lemma.endsWith(VIRAMA)) {
    const c = lemma[lemma.length - 2]
    return (NASAL_OR_LATERAL.includes(c) ? lemma + c : lemma.slice(0, -1)) + 'ுங்கள்'
  }
  const last = lemma[lemma.length - 1]
  if (FRONT_SIGNS.includes(last)) return lemma + 'யுங்கள்'
  if (SIGN[last] === undefined && !'ாூொோௌ'.includes(last)) return lemma + 'வுங்கள்'
  return lemma + 'ுங்கள்'
}

export interface Bases {
  inf: string
  pres: string
  presPl: string
  past: string
  fut: string
  ap: string
  imperPl: string
  gerund: string
}

export function bases(lemma: string, cls: number): Bases {
  const irr: TamilIrregular = { ...TAMIL_IRREGULAR[lemma], ...TAMIL_IRREGULAR[`${lemma}:${cls}`] }
  const inf = irr.inf ?? infinitive(lemma, cls)
  const ap = irr.ap ?? join(inf, 'இ')
  const presSuffix = cls >= 6 ? 'க்கிற' : 'கிற'
  const pres = irr.pres ?? lemma + presSuffix
  const presPl = irr.presPl ?? lemma + (cls >= 6 ? 'க்கின்ற' : 'கின்ற')
  const past = irr.past ?? pastBase(lemma, cls, ap)
  const futSuffix = cls >= 6 ? 'ப்ப' : cls === 5 ? 'ப' : 'வ'
  const fut = irr.fut ?? lemma + futSuffix
  const imperPl = irr.imperPl ?? imperativePolite(lemma, cls, inf)
  const gerund = irr.gerund ?? gerundBase(lemma, cls)
  return { inf, pres, presPl, past, fut, ap, imperPl, gerund }
}

export function generate(lemma: string, cls: number, tense: string, detail: string): string[] | undefined {
  const b = bases(lemma, cls)
  const i = PERSONS.indexOf(detail as Person)
  const irrPast = Boolean(TAMIL_IRREGULAR[lemma]?.past || TAMIL_IRREGULAR[`${lemma}:${cls}`]?.past)
  const cls3Past = cls === 3 && !irrPast
  switch (tense) {
    case 'present':
      return i < 0 ? undefined : [join(i === 9 ? b.presPl : b.pres, ENDINGS[i])]
    case 'past':
      if (i < 0) return undefined
      return [cls3Past ? b.ap + PAST3_ENDINGS[i] : join(b.past, ENDINGS[i])]
    case 'future':
      if (i < 0) return undefined
      return [i === 5 ? join(b.inf, 'உம்') : join(b.fut, ENDINGS[i])]
    case 'negative':
      return [b.inf + 'வில்லை']
    case 'future_negative':
      return i < 0 ? undefined : [join(b.inf, NEG_FUTURE_ENDINGS[i])]
    case 'imperative':
      return detail === '2sg' ? [lemma] : detail === '2pl_polite' ? [b.imperPl] : undefined
    case 'prohibitive':
      return detail === '2sg' ? [join(b.inf, 'ஆதே')] : detail === '2pl_polite' ? [join(b.inf, 'ஆதீர்கள்')] : undefined
    case 'nonfinite_present':
      return detail === 'adjectival_participle' ? [b.pres] : undefined
    case 'nonfinite_past':
      return detail === 'adjectival_participle' ? [b.past] : undefined
    case 'nonfinite_future':
      return detail === 'adjectival_participle' ? [join(b.inf, 'உம்')] : undefined
    case 'nonfinite_negative':
      return detail === 'adjectival_participle' ? [join(b.inf, 'ஆத')] : undefined
    case 'infinitive':
      return [detail === 'plain' ? b.inf : join(b.inf, 'ஆமல்') + ' இருக்க']
    case 'potential':
      return [detail === 'plain' ? join(b.inf, 'லாம்') : join(b.inf, 'ஆமல்') + ' இருக்கலாம்']
    case 'cohortative':
      return [detail === 'plain' ? join(b.inf, 'ட்டும்') : join(b.inf, 'ஆமல்') + ' இருக்கட்டும்']
    case 'conditional':
      return [detail === 'plain' ? (cls3Past ? b.ap + 'னால்' : join(b.past, 'ஆல்')) : join(b.inf, 'ஆவிட்டால்')]
    case 'adverbial_participle':
      return [detail === 'plain' ? (cls === 3 ? b.ap : join(b.past, 'உ')) : join(b.inf, 'ஆமல்')]
    case 'gerund':
      return [detail === 'plain' ? b.gerund : detail === 'plain_2' ? join(b.inf, 'அல்') : join(b.inf, 'ஆமை')]
    default:
      return undefined
  }
}
