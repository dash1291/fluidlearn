import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import type { ExtractItem, LanguageMemoryData } from '@/memory/types';
import { VocabularyDrawer } from '@/screens/drawer/VocabularyDrawer';
import { colors } from '@/theme/tokens';

const mockPost = jest.fn();
jest.mock('@/api/memory', () => ({ postWordMeanings: (...args: unknown[]) => mockPost(...args) }));

const base: LanguageMemoryData = {
  sessionCount: 1,
  lastSessionDate: null,
  totalExercises: 0,
  totalCorrect: 0,
  inferredLevel: 'beginner',
  words: {},
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: null,
};
const phrase = (native: string, romanized: string, english: string) => ({ native, romanized, english });

const memory: LanguageMemoryData = {
  ...base,
  words: {
    hesaru: { correctCount: 0, incorrectCount: 2, lastSeen: 1, meaning: 'name', meaningSource: 'lookup' },
    neeru: { correctCount: 3, incorrectCount: 1, lastSeen: 2, meaning: 'water', meaningSource: 'exercise' },
    mane: { correctCount: 1, incorrectCount: 0, lastSeen: 3 },
  },
  learningPlan: {
    goal: 'g',
    isDefault: false,
    milestones: [
      {
        id: 'm',
        title: 'M',
        status: 'in_progress',
        units: [
          {
            id: 'u1',
            title: 'U',
            objectives: [],
            masteryCriteria: [],
            status: 'in_progress',
            detail: {
              goalPhrases: [phrase('ನಮಸ್ತೆ', 'namaste', 'hello')],
              grammar: [],
              vocabulary: [],
              productionTasks: [],
              dialogue: [],
              exerciseProgression: [],
              pitfalls: [],
              uncertainties: [],
            },
          },
        ],
      },
    ],
    currentMilestoneId: 'm',
    createdAt: 1,
    updatedAt: 1,
  },
  vocabulary: { a: { word: 'oota', translation: 'meal', pronunciation: 'oota', firstSeen: 1 } },
};
const extract: ExtractItem[] = [{ kind: 'word', text: 'haalu', meaning: 'milk' }];

const refresh = jest.fn();
const props = (over: Partial<React.ComponentProps<typeof VocabularyDrawer>> = {}) => ({
  open: true,
  onClose: jest.fn(),
  language: 'kannada',
  languageName: 'Kannada',
  memory,
  extractItems: extract,
  refreshMemory: refresh,
  getAccessToken: () => 'tok',
  ...over,
});

beforeEach(() => {
  mockPost.mockReset();
  mockPost.mockResolvedValue(true);
  refresh.mockReset();
  refresh.mockResolvedValue(undefined);
});

describe('VocabularyDrawer', () => {
  it('shows the title, the count and the three sections', async () => {
    await render(<VocabularyDrawer {...props()} />);
    expect(screen.getByText(/Kannada vocabulary/)).toBeTruthy();
    expect(screen.getByText('3 items')).toBeTruthy();
    expect(screen.getByText('From your units')).toBeTruthy();
    expect(screen.getByText('Introduced in lessons')).toBeTruthy();
    expect(screen.getByText('Practised in exercises')).toBeTruthy();
    expect(screen.getByText('ನಮಸ್ತೆ')).toBeTruthy();
    expect(screen.getByText('namaste')).toHaveStyle({ fontStyle: 'italic', color: colors.textMuted });
    expect(screen.getByText('haalu')).toBeTruthy();
    expect(screen.getByText('3 right, 1 wrong')).toBeTruthy();
  });

  it('marks a row wrong-coloured when incorrect exceeds correct', async () => {
    await render(<VocabularyDrawer {...props()} />);
    expect(screen.getAllByTestId('vocab-row-weak')).toHaveLength(1);
    expect(screen.getByText('hesaru')).toHaveStyle({ color: colors.wrong });
    expect(screen.getByText('neeru')).not.toHaveStyle({ color: colors.wrong });
  });

  it('renders nothing when closed and calls onClose from the close button and the overlay', async () => {
    const closed = props({ open: false });
    const { rerender } = await render(<VocabularyDrawer {...closed} />);
    expect(screen.queryByText(/vocabulary/)).toBeNull();

    const open = props();
    await rerender(<VocabularyDrawer {...open} />);
    await fireEvent.press(screen.getByLabelText('Close'));
    await fireEvent.press(screen.getByLabelText('Close vocabulary'));
    expect(open.onClose).toHaveBeenCalledTimes(2);
  });

  it('filters across the three sections and says No matches.', async () => {
    await render(<VocabularyDrawer {...props()} />);
    await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'milk');
    expect(screen.getByText('haalu')).toBeTruthy();
    expect(screen.queryByText('ನಮಸ್ತೆ')).toBeNull();
    expect(screen.queryByText('Practised in exercises')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'WATER');
    expect(screen.getByText('neeru')).toBeTruthy();
    expect(screen.queryByText('haalu')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search vocabulary'), 'zzzz');
    expect(screen.getByText('No matches.')).toBeTruthy();
  });

  it('has a 16 px search input', async () => {
    await render(<VocabularyDrawer {...props()} />);
    expect(screen.getByLabelText('Search vocabulary')).toHaveStyle({ fontSize: 16 });
  });

  it('shows the empty state without search when there is nothing', async () => {
    await render(<VocabularyDrawer {...props({ memory: null, extractItems: [] })} />);
    expect(screen.getByText('Nothing recorded yet. Words appear here as your tutor introduces them.')).toBeTruthy();
    expect(screen.getByText('0 items')).toBeTruthy();
    expect(screen.queryByLabelText('Search vocabulary')).toBeNull();
    expect(screen.queryByText('No matches.')).toBeNull();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('has no strength indicator and no Practise these action', async () => {
    await render(<VocabularyDrawer {...props()} />);
    expect(screen.queryByText(/practise these/i)).toBeNull();
    expect(screen.queryByText(/strength|mastery|mastered/i)).toBeNull();
    expect(screen.queryByLabelText(/strength|mastery|practise/i)).toBeNull();
    expect(screen.queryByTestId('speaker-icon')).toBeNull();
  });

  it('posts the practised words without a meaning source to word-meanings on opening and then refreshes the memory', async () => {
    await render(<VocabularyDrawer {...props()} />);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost).toHaveBeenCalledWith('kannada', 'Kannada', ['mane'], expect.any(Function));
    expect(mockPost.mock.calls[0][3]()).toBe('tok');
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('does not refresh when the lookup failed, and looks up again on the next opening', async () => {
    mockPost.mockResolvedValue(false);
    const { rerender } = await render(<VocabularyDrawer {...props()} />);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(refresh).not.toHaveBeenCalled();

    await rerender(<VocabularyDrawer {...props({ open: false })} />);
    await rerender(<VocabularyDrawer {...props()} />);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
  });

  it('does not look anything up when every practised word has a meaning source', async () => {
    const done: LanguageMemoryData = { ...memory, words: { neeru: memory.words.neeru, hesaru: memory.words.hesaru } };
    await render(<VocabularyDrawer {...props({ memory: done })} />);
    await act(async () => {});
    expect(mockPost).not.toHaveBeenCalled();
  });
});
