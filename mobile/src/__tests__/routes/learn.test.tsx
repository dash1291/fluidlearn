import { View as MockView } from 'react-native';
import { render, screen, waitFor } from '@testing-library/react-native';

import LearnRoute from '@/app/learn/[language]/index';
import PracticeRoute from '@/app/learn/[language]/practice';

let mockParams: { language: string; again?: string; practiceSession?: string } = { language: 'kannada' };
const mockUseLesson = jest.fn();

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/agent/useLesson', () => ({
  useLesson: (...args: unknown[]) => {
    mockUseLesson(...args);
    return { displayItems: [], isStreaming: false, sendUserMessage: jest.fn() };
  },
}));
jest.mock('@/agent/usePlanDesign', () => ({
  ...jest.requireActual('@/agent/usePlanDesign'),
  usePlanDesign: () => jest.requireActual('@/agent/usePlanDesign').idlePlanActions,
}));
const mockFetchBootstrap = jest.fn();
jest.mock('@/api/bootstrap', () => ({
  ...jest.requireActual('@/api/bootstrap'),
  fetchLearnBootstrap: (...args: unknown[]) => mockFetchBootstrap(...args),
}));
const mockStartPractice = jest.fn();
jest.mock('@/api/practice', () => ({
  startPracticeSession: (...args: unknown[]) => mockStartPractice(...args),
}));
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ signOut: jest.fn(), getAccessToken: () => null }) }));
jest.mock('expo-router', () => {
  return {
    useLocalSearchParams: () => mockParams,
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <MockView testID={`link:${href}`}>{children}</MockView>
    ),
  };
});

beforeEach(() => {
  mockUseLesson.mockReset();
  mockFetchBootstrap.mockReset();
  mockFetchBootstrap.mockResolvedValue({ initialMessages: [] });
  mockStartPractice.mockReset();
  mockStartPractice.mockResolvedValue({ empty: true, initialTotalSeconds: 0 });
  mockParams = { language: 'kannada' };
});

describe('learn routes', () => {
  it('passes the route language to useLesson', async () => {
    await render(<LearnRoute />);
    await waitFor(() =>
      expect(mockUseLesson).toHaveBeenCalledWith(
        expect.objectContaining({ language: 'kannada', languageName: 'Kannada' }),
      ),
    );
    expect(screen.getByText('Kannada')).toBeTruthy();
  });

  it('reads the practiceSession route param and gives it to the bootstrap', async () => {
    mockParams = { language: 'kannada', practiceSession: 'p9' };
    await render(<LearnRoute />);
    await waitFor(() => expect(mockFetchBootstrap).toHaveBeenCalledWith('kannada', expect.any(Function), 'p9'));
  });

  it('renders Language not found with a link home for an unknown code', async () => {
    mockParams = { language: 'klingon' };
    await render(<LearnRoute />);
    expect(screen.getByText('Language not found')).toBeTruthy();
    expect(screen.getByTestId('link:/')).toBeTruthy();
    expect(mockUseLesson).not.toHaveBeenCalled();
  });

  it('renders the practice screen inside the header and starts a session for the route language', async () => {
    await render(<PracticeRoute />);
    expect(await screen.findByTestId('mode-practice')).toBeTruthy();
    await waitFor(() => expect(mockStartPractice).toHaveBeenCalledWith('kannada', expect.any(Function)));
  });

  it('starts a new practice session when the again param changes', async () => {
    const { rerender } = await render(<PracticeRoute />);
    await waitFor(() => expect(mockStartPractice).toHaveBeenCalledTimes(1));
    mockParams = { language: 'kannada', again: '123' };
    await rerender(<PracticeRoute />);
    await waitFor(() => expect(mockStartPractice).toHaveBeenCalledTimes(2));
  });

  it('renders Language not found on the practice route for an unknown code', async () => {
    mockParams = { language: 'klingon' };
    await render(<PracticeRoute />);
    expect(screen.getByText('Language not found')).toBeTruthy();
  });
});
