import { View as MockView } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { colors } from '@/theme/tokens';
import { ModeSwitch } from '@/ui/ModeSwitch';

jest.mock('expo-router', () => {
  return {
    Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
      <MockView testID={`link:${href}`}>{children}</MockView>
    ),
  };
});

describe('ModeSwitch', () => {
  it('links Learn and Practice for the language', async () => {
    await render(<ModeSwitch language="kannada" active="learn" />);
    expect(screen.getByTestId('link:/learn/kannada')).toBeTruthy();
    expect(screen.getByTestId('link:/learn/kannada/practice')).toBeTruthy();
  });

  it('marks the active part with the accent', async () => {
    await render(<ModeSwitch language="kannada" active="practice" />);
    expect(screen.getByTestId('mode-practice')).toHaveStyle({ backgroundColor: colors.accent });
    expect(screen.getByTestId('mode-learn')).not.toHaveStyle({ backgroundColor: colors.accent });
  });
});
