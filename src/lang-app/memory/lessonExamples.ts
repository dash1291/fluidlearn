export function lessonExampleWords(input: Record<string, unknown>): { word: string; translation: string }[] {
  if (!Array.isArray(input.examples)) return []
  const words: { word: string; translation: string }[] = []
  for (const e of input.examples as Record<string, unknown>[]) {
    if (e && typeof e.native === 'string' && e.native.trim() && typeof e.translation === 'string') {
      words.push({ word: e.native, translation: e.translation })
    }
  }
  return words
}
