import { describe, expect, it } from 'vitest'
import { TAMIL_IRREGULAR } from '../../src/lang-app/reference/tamil-irregular'
import { TAMIL_WRITTEN_RULES } from '../../src/lang-app/reference/tamil-rules'
import { verbReferenceFor } from '../../src/lang-app/reference/verb-reference'
import { classCandidates } from './class-cues'
import { bases, generate, join } from './rules-code'

describe('join', () => {
  it('replaces the inherent -அ of the base with the vowel sign of a vowel-initial ending', () => {
    expect(join('செய்கிற', 'ஏன்')).toBe('செய்கிறேன்')
    expect(join('செய்ய', 'உம்')).toBe('செய்யும்')
    expect(join('செய்த', 'அது')).toBe('செய்தது')
  })

  it('keeps the base unchanged before a consonant-initial ending', () => {
    expect(join('செய்ய', 'வில்லை')).toBe('செய்யவில்லை')
  })
})

describe('bases', () => {
  it('drops -ு for the infinitive of classes 1-5 and adds க்க for classes 6 and 7', () => {
    expect(bases('சாப்பிடு', 4).inf).toBe('சாப்பிட')
    expect(bases('கொடு', 6).inf).toBe('கொடுக்க')
  })

  it('doubles a nasal or lateral before the infinitive -அ and drops other consonants', () => {
    expect(bases('சொல்', 3).inf).toBe('சொல்ல')
    expect(bases('உண்', 5).inf).toBe('உண்ண')
    expect(bases('ஓய்', 2).inf).toBe('ஓய')
  })

  it('adds ய to a lemma in -இ or -ை for the infinitive', () => {
    expect(bases('அறி', 2).inf).toBe('அறிய')
    expect(bases('நுழை', 2).inf).toBe('நுழைய')
  })

  it('doubles the final consonant for the class 4 past', () => {
    expect(bases('சாப்பிடு', 4).past).toBe('சாப்பிட்ட')
    expect(bases('பெறு', 4).past).toBe('பெற்ற')
  })

  it('turns -ல் and -ள் plus த into -ன்ற and -ண்ட in the class 1 past', () => {
    expect(bases('செல்', 1).past).toBe('சென்ற')
    expect(bases('கொள்', 1).past).toBe('கொண்ட')
  })

  it('uses the listed irregular bases', () => {
    expect(bases('வா', 2)).toMatchObject({ inf: 'வர', pres: 'வருகிற', past: 'வந்த', fut: 'வருவ' })
  })
})

describe('generate', () => {
  it('builds the class 3 past from the adverbial participle with its own endings', () => {
    expect(generate('எழுது', 3, 'past', '1sg')).toEqual(['எழுதினேன்'])
    expect(generate('எழுது', 3, 'past', '3sg_neuter')).toEqual(['எழுதியது'])
    expect(generate('எழுது', 3, 'conditional', 'plain')).toEqual(['எழுதினால்'])
  })

  it('gives a class 3 verb with a listed past the ordinary endings but still an adverbial participle from the infinitive', () => {
    expect(generate('சொல்', 3, 'past', '1sg')).toEqual(['சொன்னேன்'])
    expect(generate('சொல்', 3, 'adverbial_participle', 'plain')).toEqual(['சொல்லி'])
  })

  it('uses the infinitive for the future 3sg neuter and the present 3pl neuter its own base', () => {
    expect(generate('செய்', 1, 'future', '3sg_neuter')).toEqual(['செய்யும்'])
    expect(generate('செய்', 1, 'present', '3pl_neuter')).toEqual(['செய்கின்றன'])
  })

  it('builds the 2pl imperative from the infinitive for classes 1-4 and from the lemma for classes 5-7', () => {
    expect(generate('சாப்பிடு', 4, 'imperative', '2pl_polite')).toEqual(['சாப்பிடுங்கள்'])
    expect(generate('கொடு', 6, 'imperative', '2pl_polite')).toEqual(['கொடுங்கள்'])
    expect(generate('கல்', 5, 'imperative', '2pl_polite')).toEqual(['கல்லுங்கள்'])
    expect(generate('நட', 7, 'imperative', '2pl_polite')).toEqual(['நடவுங்கள்'])
    expect(generate('குடி', 6, 'imperative', '2pl_polite')).toEqual(['குடியுங்கள்'])
  })

  it('returns nothing for a row the key does not have', () => {
    expect(generate('செய்', 1, 'imperative', '1sg')).toBeUndefined()
  })
})

describe('class cues', () => {
  it('gives one candidate for a lemma in -ட or -ற without a vowel sign', () => {
    expect(classCandidates('நட')).toEqual([7])
  })

  it('separates -டு after a short syllable from -டு after a long one', () => {
    expect(classCandidates('சுடு')).toEqual([4, 6])
    expect(classCandidates('ஓடு')).toEqual([3])
  })

  it('leaves -இ lemmas between classes 2 and 6', () => {
    expect(classCandidates('அறி')).toEqual([2, 6])
  })
})

describe('Tamil reference text', () => {
  it('is what verbReferenceFor returns for Tamil, with the rules and the example verbs', () => {
    const reference = verbReferenceFor('tamil') ?? ''
    expect(reference).toContain(TAMIL_WRITTEN_RULES)
    expect(reference).toContain('செய்கிறேன்')
    expect(reference).toContain('சாப்பிடுங்கள்')
  })

  it('names every listed irregular form', () => {
    for (const [lemma, irr] of Object.entries(TAMIL_IRREGULAR)) {
      for (const form of Object.values(irr)) expect(TAMIL_WRITTEN_RULES, `${lemma} ${form}`).toContain(form)
    }
  })
})
