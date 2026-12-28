import { render, screen } from '@testing-library/react-native';

import { HeaderMenu } from '@/screens/learn/HeaderMenu';

let mockSession: { user: { email: string } } | null = null;
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ session: mockSession }) }));

const base = { open: true, onClose: jest.fn(), onSignOut: jest.fn() };

describe('HeaderMenu', () => {
  it('shows the account email when a session exists', async () => {
    mockSession = { user: { email: 'asha.rao@example.com' } };
    await render(<HeaderMenu {...base} />);
    expect(screen.getByText('asha.rao@example.com')).toBeTruthy();
    expect(screen.getByText('Sign out')).toBeTruthy();
  });

  it('has no account line without a session', async () => {
    mockSession = null;
    await render(<HeaderMenu {...base} />);
    expect(screen.queryByText(/@/)).toBeNull();
  });

  it('shows the total line only when given', async () => {
    mockSession = null;
    const { rerender } = await render(<HeaderMenu {...base} />);
    expect(screen.queryByText(/Total studied/)).toBeNull();
    await rerender(<HeaderMenu {...base} totalSeconds={3725} />);
    expect(screen.getByText('Total studied 1h 2m')).toBeTruthy();
  });
});
