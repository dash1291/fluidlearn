import { act, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { useEffect } from 'react';
import { Text } from 'react-native';

import RootLayout from '@/app/_layout';
import { useAuth } from '@/auth/AuthProvider';

type Listener = (event: string, session: { access_token: string; user: { id: string } } | null) => void;

const mockClient = {
  auth: {
    getSession: jest.fn(),
    onAuthStateChange: jest.fn(),
    signOut: jest.fn(),
  },
};
let listener: Listener;

jest.mock('@/auth/supabase', () => ({ getSupabase: () => mockClient }));

const session = (token: string) => ({ access_token: token, user: { id: 'u1' } });

const seen: { auth?: ReturnType<typeof useAuth> } = {};
function Lesson() {
  const auth = useAuth();
  useEffect(() => {
    seen.auth = auth;
  });
  return <Text>LESSON</Text>;
}

function mountApp() {
  return renderRouter({
    _layout: RootLayout,
    index: Lesson,
    login: () => <Text>LOGIN</Text>,
  });
}

beforeEach(() => {
  mockClient.auth.getSession.mockReset();
  mockClient.auth.signOut.mockReset().mockResolvedValue({ error: null });
  mockClient.auth.onAuthStateChange.mockReset().mockImplementation((cb: Listener) => {
    listener = cb;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
});

describe('AuthProvider and the root gate', () => {
  it('renders the login route when there is no session', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: null } });
    await mountApp();

    expect(await screen.findByText('LOGIN')).toBeTruthy();
    expect(screen.queryByText('LESSON')).toBeNull();
  });

  it('renders the lesson screen when there is a session', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: session('t1') } });
    await mountApp();

    expect(await screen.findByText('LESSON')).toBeTruthy();
    expect(screen.queryByText('LOGIN')).toBeNull();
  });

  it('getAccessToken returns the token of the latest onAuthStateChange session', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: session('t1') } });
    await mountApp();
    await screen.findByText('LESSON');
    expect(seen.auth!.getAccessToken()).toBe('t1');

    await act(async () => {
      listener('TOKEN_REFRESHED', session('t2'));
    });
    expect(seen.auth!.getAccessToken()).toBe('t2');
  });

  it('signOut calls supabase.auth.signOut', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: session('t1') } });
    await mountApp();
    await screen.findByText('LESSON');

    await act(async () => {
      await seen.auth!.signOut();
    });
    await waitFor(() => expect(mockClient.auth.signOut).toHaveBeenCalledTimes(1));
  });

  it('goes back to the login route after the session ends', async () => {
    mockClient.auth.getSession.mockResolvedValue({ data: { session: session('t1') } });
    await mountApp();
    await screen.findByText('LESSON');

    await act(async () => {
      listener('SIGNED_OUT', null);
    });
    expect(await screen.findByText('LOGIN')).toBeTruthy();
  });
});
