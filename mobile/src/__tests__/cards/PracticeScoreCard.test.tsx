import { render, screen } from '@testing-library/react-native';
import { View as MockView } from 'react-native';

import { PracticeProvider } from '@/cards/practiceContext';
import { PracticeScoreCard } from '@/cards/PracticeScoreCard';
import type { PracticeSummaryData } from '@/cards/practiceSummary';
import { colors } from '@/theme/tokens';

jest.mock('expo-router', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <MockView testID={`link:${href}`}>{children}</MockView>
  ),
}));

const summary: PracticeSummaryData = {
  score: 1,
  size: 3,
  results: [
    { itemId: 'a', label: 'neeru (water)', correct: true, answer: 'neeru', correctForm: '', correction: '' },
    { itemId: 'b', label: 'mane (house)', correct: false, answer: 'mana', correctForm: 'mane', correction: 'Short vowel.' },
    { itemId: 'c', label: 'bari (only)', correct: false, answer: 'bar', correctForm: 'bari', correction: '' },
  ],
  areas: [
    {
      causeItemId: 'a',
      label: 'neeru (water)',
      misses: [{ testedItemId: 'b', missNote: 'Vowel length.', answer: 'mana', correctForm: 'mane' }],
    },
    {
      causeItemId: 'c',
      label: 'bari (only)',
      misses: [{ testedItemId: 'c', missNote: 'Ending dropped.', answer: 'bar', correctForm: 'bari' }],
    },
  ],
  pastScores: [],
};

function show(data: PracticeSummaryData, ctx: { language?: string; sessionId?: string } = { language: 'kannada', sessionId: 's1' }) {
  return render(
    <PracticeProvider value={ctx}>
      <PracticeScoreCard input={data} submitted={false} toolCallId="t" onSubmit={jest.fn()} />
    </PracticeProvider>,
  );
}

describe('PracticeScoreCard', () => {
  it('shows the label and the total with the number in the display font', async () => {
    await show(summary);

    expect(screen.getByText('Practice score')).toBeTruthy();
    expect(screen.getByTestId('score-number')).toHaveStyle({ fontSize: 24, fontFamily: 'Fraunces_600SemiBold' });
    expect(screen.getByText(/of 3 right/)).toHaveStyle({ color: colors.textMuted });
  });

  it('lists a numbered row per result with the right and wrong pills', async () => {
    await show(summary);

    expect(screen.getAllByTestId('score-row')).toHaveLength(3);
    expect(screen.getByTestId('item-0')).toHaveTextContent('neeru (water): neeru');
    expect(screen.getByTestId('item-1')).toHaveTextContent(/^mane \(house\)$/);
    expect(screen.getByText('Correct')).toBeTruthy();
    expect(screen.getAllByText('Not quite')).toHaveLength(2);
    expect(screen.getByTestId('pill-0')).toHaveStyle({ backgroundColor: colors.correctBg });
    expect(screen.getByTestId('pill-1')).toHaveStyle({ backgroundColor: colors.wrongBg });
  });

  it('gives a wrong row its sub-line with the correction and the cause when another item caused it', async () => {
    await show(summary);

    expect(screen.getByTestId('score-sub-1')).toHaveTextContent(
      'You wrote mana. Correct: mane. Short vowel. Miss came from neeru (water).',
    );
    expect(screen.getByTestId('score-sub-2')).toHaveTextContent('You wrote bar. Correct: bari.');
    expect(screen.getByTestId('score-sub-2')).not.toHaveTextContent('Miss came from');
    expect(screen.queryByTestId('score-sub-0')).toBeNull();
  });

  it('lists the areas to work on with the joined miss text', async () => {
    await show(summary);

    expect(screen.getByText('Areas to work on')).toBeTruthy();
    expect(screen.getByTestId('area-0')).toHaveTextContent('neeru (water). Vowel length. You wrote mana; correct is mane.');
    expect(screen.getByTestId('area-1')).toHaveTextContent('bari (only). Ending dropped. You wrote bar; correct is bari.');
  });

  it('draws the history chart only with past scores', async () => {
    const { unmount } = await show(summary);
    expect(screen.queryByTestId('score-history')).toBeNull();
    await unmount();

    await show({ ...summary, pastScores: [{ score: 2, size: 3, finishedAt: 1 }, { score: 3, size: 3, finishedAt: 2 }] });
    expect(screen.getByTestId('score-history')).toBeTruthy();
    expect(screen.getAllByTestId('history-point')).toHaveLength(3);
  });

  it('links to Learn with the session, to a fresh practice, and back to the lesson', async () => {
    await show(summary);

    expect(screen.getByText('Work on these in Learn')).toBeTruthy();
    expect(screen.getByTestId('link:/learn/kannada?practiceSession=s1')).toBeTruthy();
    expect(screen.getByText('Practice again')).toBeTruthy();
    expect(screen.getByTestId(/^link:\/learn\/kannada\/practice\?again=\d+$/)).toBeTruthy();
    expect(screen.getByText('Back to the lesson')).toBeTruthy();
    expect(screen.getByTestId('link:/learn/kannada')).toBeTruthy();
  });

  it('has no "Work on these in Learn" without areas', async () => {
    await show({ ...summary, areas: [] });

    expect(screen.queryByText('Work on these in Learn')).toBeNull();
    expect(screen.queryByText('Areas to work on')).toBeNull();
    expect(screen.getByText('Practice again')).toBeTruthy();
  });
});
