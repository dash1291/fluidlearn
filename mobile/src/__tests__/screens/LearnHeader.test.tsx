import { View as MockView } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { getLanguage } from '@/config/languages';
import { LearnHeader } from '@/screens/learn/LearnHeader';

const mockSignOut = jest.fn();
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ signOut: mockSignOut }) }));
jest.mock('expo-router', () => {
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <MockView testID={`link:${href}`}>{children}</MockView>
    ),
  };
});

const kannada = getLanguage('kannada')!;

describe('LearnHeader', () => {
  it('shows the flag, the name and a Back link home', async () => {
    await render(<LearnHeader language={kannada} active="learn" />);
    expect(screen.getByText(kannada.flag)).toBeTruthy();
    expect(screen.getByText('Kannada')).toBeTruthy();
    expect(screen.getByTestId('link:/')).toBeTruthy();
    expect(screen.getByLabelText('Back')).toBeTruthy();
  });

  it('has no mode switch and no Sign out text in the header', async () => {
    await render(<LearnHeader language={kannada} active="practice" />);
    expect(screen.queryByTestId('mode-practice')).toBeNull();
    expect(screen.queryByTestId('mode-learn')).toBeNull();
    expect(screen.queryByText('Sign out')).toBeNull();
  });

  it('shows the session timer as m:ss without a caption, only when given', async () => {
    const { rerender } = await render(<LearnHeader language={kannada} active="learn" />);
    expect(screen.queryByTestId('study-timer')).toBeNull();
    await rerender(<LearnHeader language={kannada} active="learn" sessionSeconds={65} totalSeconds={3725} />);
    expect(screen.getByText('1:05')).toBeTruthy();
    expect(screen.queryByText(/This session/)).toBeNull();
  });

  it('opens the menu with the total and Sign out, and signs out', async () => {
    mockSignOut.mockClear();
    await render(<LearnHeader language={kannada} active="learn" sessionSeconds={5} totalSeconds={3725} />);
    expect(screen.queryByText('Sign out')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Menu'));
    expect(screen.getByText('Total studied 1h 2m')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sign out'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('shows the Vocabulary button only when it has a handler, and calls it', async () => {
    const { rerender } = await render(<LearnHeader language={kannada} active="learn" />);
    expect(screen.queryByLabelText('Vocabulary')).toBeNull();
    const open = jest.fn();
    await rerender(<LearnHeader language={kannada} active="learn" onOpenVocabulary={open} />);
    await fireEvent.press(screen.getByLabelText('Vocabulary'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('runs a given sign-out handler instead of signing out directly', async () => {
    mockSignOut.mockClear();
    const out = jest.fn();
    await render(<LearnHeader language={kannada} active="learn" onSignOut={out} />);
    await fireEvent.press(screen.getByLabelText('Menu'));
    await fireEvent.press(screen.getByText('Sign out'));
    expect(out).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
