import { View as MockView } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { SUPPORTED_LANGUAGES } from '@/config/languages';
import { LanguagePickerScreen } from '@/screens/home/LanguagePickerScreen';

const mockSignOut = jest.fn();
jest.mock('@/auth/AuthProvider', () => ({
  useAuth: () => ({ signOut: mockSignOut, user: { email: 'asha.rao@example.com' } }),
}));
jest.mock('expo-router', () => {
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <MockView testID={`link:${href}`}>{children}</MockView>
    ),
  };
});

beforeEach(() => mockSignOut.mockReset());

describe('LanguagePickerScreen', () => {
  it('shows the title and subtitle', async () => {
    await render(<LanguagePickerScreen />);
    expect(screen.getByText('Fluid')).toBeTruthy();
    expect(screen.getByText('Learn a language with your AI tutor')).toBeTruthy();
  });

  it('shows ten cards with native and English names, each linking to its lesson', async () => {
    await render(<LanguagePickerScreen />);
    expect(SUPPORTED_LANGUAGES).toHaveLength(10);
    for (const lang of SUPPORTED_LANGUAGES) {
      expect(screen.getByTestId(`link:/learn/${lang.code}`)).toBeTruthy();
      expect(screen.getAllByText(lang.nativeName).length).toBeGreaterThan(0);
      expect(screen.getAllByText(lang.name).length).toBeGreaterThan(0);
    }
  });

  it('shows the email local part and signs out', async () => {
    await render(<LanguagePickerScreen />);
    expect(screen.getByText('asha.rao')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sign out'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
