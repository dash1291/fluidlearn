import { render, screen } from '@testing-library/react-native';

import type { PracticeSummaryData } from '@/cards/practiceSummary';
import { historyPoints, ScoreHistory } from '@/cards/ScoreHistory';

const summary = (pastScores: PracticeSummaryData['pastScores'], score = 5, size = 5): PracticeSummaryData => ({
  score,
  size,
  results: [],
  areas: [],
  pastScores,
});
const past = (score: number, size = 5) => ({ score, size, finishedAt: 1 });

describe('historyPoints', () => {
  it('places two past scores and the current one by the website formulas', () => {
    expect(historyPoints(summary([past(2), past(4)], 5))).toEqual([
      { score: 2, x: 46, y: 100 - (80 * 2) / 5, label: '1' },
      { score: 4, x: 166, y: 100 - (80 * 4) / 5, label: '2' },
      { score: 5, x: 286, y: 20, label: 'This' },
    ]);
  });

  it('keeps only the last 6 past scores', () => {
    const many = [1, 2, 3, 4, 5, 0, 1, 2].map((s) => past(s));
    const points = historyPoints(summary(many));
    expect(points).toHaveLength(7);
    expect(points[0].score).toBe(3);
  });

  it('scales a past session of another size by its own size', () => {
    expect(historyPoints(summary([past(1, 2)], 3, 6))[0].y).toBe(60);
  });
});

describe('ScoreHistory', () => {
  it('draws one point per score with the current one solid', async () => {
    await render(<ScoreHistory summary={summary([past(2), past(4)], 5)} />);

    const points = screen.getAllByTestId('history-point');
    expect(points).toHaveLength(3);
    expect(points.map((p) => p.props.cx)).toEqual([46, 166, 286]);
    expect(points.map((p) => p.props.r)).toEqual([3.5, 3.5, 5]);
  });

  it('renders nothing without past scores', async () => {
    await render(<ScoreHistory summary={summary([])} />);
    expect(screen.queryByTestId('score-history')).toBeNull();
  });
});
