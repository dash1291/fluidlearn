// Mirrors PracticeSummaryData in the website's src/lang-app/practice/summary.ts.
export type PracticeSummaryData = {
  score: number;
  size: number;
  results: {
    itemId: string;
    label: string;
    correct: boolean;
    answer: string;
    correctForm: string;
    correction: string;
  }[];
  areas: {
    causeItemId: string;
    label: string;
    misses: { testedItemId: string; missNote: string; answer: string; correctForm: string }[];
  }[];
  pastScores: { score: number; size: number; finishedAt: number }[];
};
