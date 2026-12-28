import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppHeader } from '@/ui/AppHeader';

const mockSignOut = jest.fn();
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ signOut: mockSignOut }) }));

describe('AppHeader', () => {
  it('renders left, title and right', async () => {
    await render(<AppHeader left={<Text>L</Text>} title={<Text>T</Text>} right={<Text>R</Text>} />);
    expect(screen.getByText('L')).toBeTruthy();
    expect(screen.getByText('T')).toBeTruthy();
    expect(screen.getByText('R')).toBeTruthy();
  });

  it('opens the menu from the Menu button and signs out', async () => {
    mockSignOut.mockClear();
    await render(<AppHeader title={<Text>T</Text>} />);
    expect(screen.queryByText('Sign out')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Menu'));
    await fireEvent.press(screen.getByText('Sign out'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
