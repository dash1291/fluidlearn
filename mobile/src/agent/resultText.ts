// Copy of the website's src/lang-app/practice/resultText.ts; a test compares them.
export function formatPracticeResult(toolName: string, result: unknown): string | undefined {
  if (!result || typeof result !== 'object') return undefined;
  const r = result as Record<string, unknown>;
  switch (toolName) {
    case 'show_fill_blank':
    case 'show_translation':
      return typeof r.answer === 'string' ? `User submitted: "${r.answer}".` : undefined;
    case 'show_multiple_choice':
      return typeof r.selected === 'string' ? `User selected "${r.selected}".` : undefined;
    case 'show_arrange':
      return Array.isArray(r.order) ? `User arranged: [${(r.order as string[]).join(', ')}].` : undefined;
    default:
      return undefined;
  }
}
