export interface TamilIrregular {
  inf?: string
  pres?: string
  presPl?: string
  past?: string
  fut?: string
  ap?: string
  imperPl?: string
  gerund?: string
}

export const TAMIL_IRREGULAR: Record<string, TamilIrregular> = {
  செய்: { inf: 'செய்ய', imperPl: 'செய்யுங்கள்' },
  பெய்: { inf: 'பெய்ய' },
  முயல்: { inf: 'முயல' },
  பயில்: { inf: 'பயில', gerund: 'பயிறல்' },
  வா: { inf: 'வர', pres: 'வருகிற', presPl: 'வருகின்ற', past: 'வந்த', fut: 'வருவ', imperPl: 'வாருங்கள்', gerund: 'வருதல்' },
  தா: { inf: 'தர', pres: 'தருகிற', presPl: 'தருகின்ற', past: 'தந்த', fut: 'தருவ', imperPl: 'தாருங்கள்', gerund: 'தருதல்' },
  போ: { inf: 'போக', past: 'போன', ap: 'போய்', imperPl: 'போங்கள்' },
  சொல்: { past: 'சொன்ன', gerund: 'சொல்லுதல்' },
  ஆகு: { pres: 'ஆகிற' },
  கேள்: { inf: 'கேட்க', pres: 'கேட்கிற', presPl: 'கேட்கின்ற', past: 'கேட்ட', fut: 'கேட்ப', imperPl: 'கேளுங்கள்', gerund: 'கேட்டல்' },
  நில்: { inf: 'நிற்க', pres: 'நிற்கிற', presPl: 'நிற்கின்ற', past: 'நின்ற', fut: 'நிற்ப', gerund: 'நிற்றல்' },
  கல்: { inf: 'கற்க', pres: 'கற்கிற', presPl: 'கற்கின்ற', past: 'கற்ற', fut: 'கற்ப', gerund: 'கற்றல்' },
  தின்: { pres: 'தின்கிற', presPl: 'தின்கின்ற', past: 'தின்ற', fut: 'தின்ப', gerund: 'தின்றல்' },
  காண்: { inf: 'காண', past: 'கண்ட', imperPl: 'காணுங்கள்', gerund: 'காணுதல்' },
  பூண்: { inf: 'பூண', imperPl: 'பூணுங்கள்', gerund: 'பூண்டல்' },
  உண்: { gerund: 'உண்டல்' },
  'உண்:1': { past: 'உண்ட', fut: 'உண்ணுவ', gerund: 'உண்டல்' },
}
