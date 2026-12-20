export function readMultipleChoiceOptions(value: unknown): string[] | null {
  const parsed = typeof value === 'string' ? parseJson(value) : value
  if (!Array.isArray(parsed) || !parsed.every(o => typeof o === 'string')) return null
  return parsed
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
