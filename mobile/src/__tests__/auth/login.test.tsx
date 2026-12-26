import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Login from '@/app/login';
import { getGoogleIdToken } from '@/auth/google';

const mockClient = {
  auth: {
    signInWithIdToken: jest.fn(),
    signInWithPassword: jest.fn(),
  },
};

jest.mock('@/auth/supabase', () => ({ getSupabase: () => mockClient }));
jest.mock('@/auth/google', () => ({ getGoogleIdToken: jest.fn() }));

const original = process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER;

beforeEach(() => {
  mockClient.auth.signInWithIdToken.mockReset().mockResolvedValue({ error: null });
  mockClient.auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  (getGoogleIdToken as jest.Mock).mockReset();
});

afterEach(() => {
  if (original === undefined) delete process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER;
  else process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER = original;
});

describe('login screen', () => {
  it('shows the test learner form when EXPO_PUBLIC_ENABLE_TEST_LEARNER is 1', async () => {
    process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER = '1';
    await render(<Login />);

    expect(screen.getByPlaceholderText('Email')).toBeTruthy();
    expect(screen.getByPlaceholderText('Password')).toBeTruthy();
  });

  it('hides the test learner form otherwise', async () => {
    delete process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER;
    await render(<Login />);

    expect(screen.queryByPlaceholderText('Email')).toBeNull();
    expect(screen.queryByPlaceholderText('Password')).toBeNull();
  });

  it('signs in with email and password through the test learner form', async () => {
    process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER = '1';
    await render(<Login />);

    await fireEvent.changeText(screen.getByPlaceholderText('Email'), 'tester@example.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Password'), 'pw');
    await fireEvent.press(screen.getByText('Sign in with email'));

    await waitFor(() =>
      expect(mockClient.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'tester@example.com',
        password: 'pw',
      }),
    );
  });

  it('passes the Google ID token to signInWithIdToken', async () => {
    (getGoogleIdToken as jest.Mock).mockResolvedValue('google-id-token');
    await render(<Login />);

    await fireEvent.press(screen.getByText('Sign in with Google'));

    await waitFor(() =>
      expect(mockClient.auth.signInWithIdToken).toHaveBeenCalledWith({
        provider: 'google',
        token: 'google-id-token',
      }),
    );
  });

  it('does not call Supabase when the Google sign-in is cancelled', async () => {
    (getGoogleIdToken as jest.Mock).mockResolvedValue(null);
    await render(<Login />);

    await fireEvent.press(screen.getByText('Sign in with Google'));

    await waitFor(() => expect(getGoogleIdToken).toHaveBeenCalled());
    expect(mockClient.auth.signInWithIdToken).not.toHaveBeenCalled();
  });
});
