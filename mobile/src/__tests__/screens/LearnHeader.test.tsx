import { View as MockView } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { getLanguage } from '@/config/languages';
import { LearnHeader } from '@/screens/learn/LearnHeader';
import { colors } from '@/theme/tokens';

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

  it('links both modes and marks the current route active', async () => {
    await render(<LearnHeader language={kannada} active="practice" />);
    expect(screen.getByTestId('link:/learn/kannada')).toBeTruthy();
    expect(screen.getByTestId('link:/learn/kannada/practice')).toBeTruthy();
    expect(screen.getByTestId('mode-practice')).toHaveStyle({ backgroundColor: colors.accent });
  });

  it('signs out', async () => {
    await render(<LearnHeader language={kannada} active="learn" />);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('shows the Vocabulary button only when it has a handler, and calls it', async () => {
    const { rerender } = await render(<LearnHeader language={kannada} active="learn" />);
    expect(screen.queryByText('Vocabulary')).toBeNull();
    const open = jest.fn();
    await rerender(<LearnHeader language={kannada} active="learn" onOpenVocabulary={open} />);
    await fireEvent.press(screen.getByText('Vocabulary'));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('runs a given sign-out handler instead of signing out directly', async () => {
    mockSignOut.mockClear();
    const out = jest.fn();
    await render(<LearnHeader language={kannada} active="learn" onSignOut={out} />);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(out).toHaveBeenCalledTimes(1);
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
