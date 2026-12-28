import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import Login from '@/app/login';
import { signInWithGoogle } from '@/auth/google';

const mockClient = {
  auth: {
    signInWithPassword: jest.fn(),
  },
};

jest.mock('@/auth/supabase', () => ({ getSupabase: () => mockClient }));
jest.mock('@/auth/google', () => ({ signInWithGoogle: jest.fn() }));

const original = process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER;

beforeEach(() => {
  mockClient.auth.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  (signInWithGoogle as jest.Mock).mockReset().mockResolvedValue(undefined);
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

  it('starts the Google redirect sign-in when the Google button is pressed', async () => {
    await render(<Login />);

    await fireEvent.press(screen.getByText('Sign in with Google'));

    await waitFor(() => expect(signInWithGoogle).toHaveBeenCalledTimes(1));
  });

  it('shows the error message when the Google sign-in fails', async () => {
    (signInWithGoogle as jest.Mock).mockRejectedValue(new Error('provider off'));
    await render(<Login />);

    await fireEvent.press(screen.getByText('Sign in with Google'));

    expect(await screen.findByText('provider off')).toBeTruthy();
  });
});
