import { SUMMARY_PREFIX } from '@fluid/ui/types'

export function learnSummaryFrom(messages: unknown[] | null | undefined): string | null {
  const first = messages?.[0] as { role?: string; content?: unknown } | undefined
  if (!first || first.role !== 'user') return null
  const c = first.content
  const text =
    typeof c === 'string'
      ? c
      : Array.isArray(c)
        ? c.filter((b): b is { type: string; text: string } => b?.type === 'text').map((b) => b.text).join('')
        : ''
  return text.startsWith(SUMMARY_PREFIX) ? text.slice(SUMMARY_PREFIX.length) : null
}
