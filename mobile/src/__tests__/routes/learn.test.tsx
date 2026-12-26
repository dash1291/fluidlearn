import { View as MockView } from 'react-native';
import { render, screen, waitFor } from '@testing-library/react-native';

import LearnRoute from '@/app/learn/[language]/index';
import PracticeRoute from '@/app/learn/[language]/practice';

let mockParams: { language: string } = { language: 'kannada' };
const mockUseLesson = jest.fn();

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
jest.mock('@/api/bootstrap', () => ({
  ...jest.requireActual('@/api/bootstrap'),
  fetchLearnBootstrap: async () => ({ initialMessages: [] }),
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

  it('renders Language not found with a link home for an unknown code', async () => {
    mockParams = { language: 'klingon' };
    await render(<LearnRoute />);
    expect(screen.getByText('Language not found')).toBeTruthy();
    expect(screen.getByTestId('link:/')).toBeTruthy();
    expect(mockUseLesson).not.toHaveBeenCalled();
  });

  it('renders the practice placeholder inside the header', async () => {
    await render(<PracticeRoute />);
    expect(screen.getByText('Practice arrives with M7')).toBeTruthy();
    expect(screen.getByTestId('mode-practice')).toBeTruthy();
  });

  it('renders Language not found on the practice route for an unknown code', async () => {
    mockParams = { language: 'klingon' };
    await render(<PracticeRoute />);
    expect(screen.getByText('Language not found')).toBeTruthy();
  });
});
