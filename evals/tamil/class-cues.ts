const SHORT_SIGNS = 'ிுெொ'
const INDEPENDENT_SHORT = 'அஇஉஎஒ'

function precedingSyllableIsShort(stem: string): boolean {
  const before = stem[stem.length - 2]
  if (before === undefined || before === '்') return false
  if (SHORT_SIGNS.includes(before) || INDEPENDENT_SHORT.includes(before)) return true
  return /[க-ஹ]/.test(before)
}

export function classCandidates(word: string): number[] {
  const last = word[word.length - 1]
  if (last === 'ட' || last === 'ற') return [7]
  if (last === 'ு') {
    const c = word[word.length - 2]
    if ((c === 'ட' || c === 'ற') && precedingSyllableIsShort(word.slice(0, -1))) return [4, 6]
    return [3]
  }
  if (last === 'ி' || last === 'ை') return [2, 6]
  if (last === 'ா') return [2, 3]
  if (last === '்') {
    const c = word[word.length - 2]
    if (c === 'ய') return [1, 2]
    if (c === 'ல' || c === 'ள') return [1, 3, 5]
    if (c === 'ண' || c === 'ன') return [5]
    if (c === 'ர' || c === 'ழ') return [2, 6]
  }
  return [1, 2, 3, 4, 5, 6, 7]
}
