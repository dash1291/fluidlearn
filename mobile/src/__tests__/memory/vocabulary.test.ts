import { buildVocabulary, matchesQuery, normaliseKey } from '@/memory/vocabulary';
import type { ExtractItem, LanguageMemoryData as Mobile } from '@/memory/types';
import { matchesQuery as websiteMatchesQuery } from '../../../../src/app/learn/[language]/matchesQuery';
import { normaliseKey as websiteNormaliseKey } from '../../../../src/lang-app/memory/normaliseKey';
import type { LanguageMemoryData as Website } from '../../../../src/lang-app/memory/types';

// The website's store.ts is read with requireActual so tsc does not type-check its server-side imports.
jest.mock('@fluid/ui', () => ({ lsGet: jest.fn(), lsSet: jest.fn() }), { virtual: true });
const websiteBuild: (data: Website | null | undefined, items: ExtractItem[]) => unknown =
  jest.requireActual('../../../../src/lang-app/memory/store').buildVocabulary;

// Compile-time drift check: tsc fails when the copied types stop being mutually assignable.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const memorySame: Same<Mobile, Website> = true;

const phrase = (native: string, romanized: string, english: string) => ({ native, romanized, english });
const detail = (goal: ReturnType<typeof phrase>[], vocab: ReturnType<typeof phrase>[]) => ({
  goalPhrases: goal,
  grammar: [],
  vocabulary: vocab,
  productionTasks: [],
  dialogue: [],
  exerciseProgression: [],
  pitfalls: [],
  uncertainties: [],
});

const memory: Mobile = {
  sessionCount: 3,
  lastSessionDate: 1,
  totalExercises: 10,
  totalCorrect: 6,
  inferredLevel: 'beginner',
  words: {
    namaste: { correctCount: 3, incorrectCount: 1, lastSeen: 1, meaning: 'hello', meaningSource: 'lookup' },
    'Hesaru ': { correctCount: 0, incorrectCount: 2, lastSeen: 2 },
    neeru: { correctCount: 2, incorrectCount: 0, lastSeen: 3, meaning: 'water' },
    mane: { correctCount: 1, incorrectCount: 1, lastSeen: 4 },
  },
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: {
    goal: 'g',
    isDefault: false,
    milestones: [
      {
        id: 'm1',
        title: 'M',
        status: 'in_progress',
        units: [
          { id: 'u1', title: 'U1', objectives: [], masteryCriteria: [], status: 'in_progress', detail: detail([phrase('ನಮಸ್ತೆ', 'namaste', 'hello')], [phrase('ಮನೆ', 'mane', 'house')]) },
          { id: 'u2', title: 'U2', objectives: [], masteryCriteria: [], status: 'pending', detail: detail([phrase('x', 'x', 'x')], []) },
          { id: 'u3', title: 'U3', objectives: [], masteryCriteria: [], status: 'in_progress' },
        ],
      },
    ],
    currentMilestoneId: 'm1',
    createdAt: 1,
    updatedAt: 1,
  },
  vocabulary: {
    a: { word: 'neeru', translation: 'water', firstSeen: 20 },
    b: { word: 'oota', translation: 'meal', pronunciation: 'oota!', firstSeen: 10 },
  },
};

const extract: ExtractItem[] = [
  { kind: 'word', text: 'Neeru', meaning: 'water again' },
  { kind: 'word', text: 'haalu', romanized: 'haalu', meaning: 'milk' },
  { kind: 'phrase', text: 'ಹಾಲು', romanized: 'HAALU', meaning: 'milk dup' },
  { kind: 'phrase', text: '  ', meaning: 'blank' },
];

describe('vocabulary builders', () => {
  it('compiles the type drift checks', () => {
    expect(memorySame).toBe(true);
    const kinds: readonly string[] = jest.requireActual('../../../../src/lang-app/practice/compactions').EXTRACT_KINDS;
    const kind: ExtractItem['kind'][] = ['word', 'verb_form', 'phrase', 'pattern'];
    expect(kinds).toEqual(kind);
  });

  it('equals the website buildVocabulary on fixtures', () => {
    const fixtures: [Mobile | null | undefined, ExtractItem[]][] = [
      [memory, []],
      [memory, extract],
      [null, extract],
      [undefined, []],
      [{ ...memory, learningPlan: null, vocabulary: undefined }, extract],
    ];
    for (const [data, items] of fixtures) expect(buildVocabulary(data, items)).toEqual(websiteBuild(data as Website | null | undefined, items));
  });

  it('builds the three sections', () => {
    const v = buildVocabulary(memory, extract);
    expect(v.fromPlan.map((p) => `${p.unitId}:${p.native}`)).toEqual(['u1:ನಮಸ್ತೆ', 'u1:ಮನೆ']);
    expect(v.fromCards.map((w) => w.word)).toEqual(['oota', 'neeru', 'haalu']);
    expect(v.practised.map((w) => w.word)).toEqual(['Hesaru ', 'namaste', 'mane', 'neeru']);
  });

  it('takes meanings from the plan and flags words that need a lookup', () => {
    const v = buildVocabulary(memory);
    const byWord = Object.fromEntries(v.practised.map((w) => [w.word.trim(), w]));
    expect(byWord.mane).toMatchObject({ meaning: 'house', needsLookup: true });
    expect(byWord.namaste).toMatchObject({ meaning: 'hello', needsLookup: false });
    expect(byWord.neeru).toMatchObject({ meaning: 'water', needsLookup: true });
    expect(byWord.Hesaru).toMatchObject({ meaning: null, needsLookup: true });
  });

  it('is empty without data', () => {
    expect(buildVocabulary(null)).toEqual({ fromPlan: [], fromCards: [], practised: [] });
  });

  it('normaliseKey and matchesQuery equal the website', () => {
    for (const t of [' Namaste ', 'ನಮಸ್ತೆ', '']) expect(normaliseKey(t)).toBe(websiteNormaliseKey(t));
    const fields = [['Namaste', null, 'hello'], [undefined, 'ಮನೆ'], []];
    for (const f of fields) for (const q of ['', ' ', 'NAM', 'ಮನೆ', 'zzz', 'hel']) expect(matchesQuery(f, q)).toBe(websiteMatchesQuery(f, q));
  });
});
