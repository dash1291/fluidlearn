import { formatPracticeResult } from '@/agent/resultText';
import { formatPracticeResult as website } from '../../../../src/lang-app/practice/resultText';

describe('formatPracticeResult', () => {
  it('matches the website on a table of results', () => {
    const tools = ['show_fill_blank', 'show_translation', 'show_multiple_choice', 'show_arrange', 'show_flashcard', 'ask_choice'];
    const results: unknown[] = [
      { answer: 'x' },
      { answer: 3 },
      { selected: 'A', selected_index: 0 },
      { selected_index: 1 },
      { order: ['a', 'b'] },
      { order: [] },
      { rating: 'good' },
      { choice: 'Yes' },
      { skipped: true },
      null,
      'text',
    ];
    for (const t of tools) for (const r of results) expect(formatPracticeResult(t, r)).toBe(website(t, r));
  });
});
