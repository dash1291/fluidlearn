import { renderHook, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { signInWithGoogle, useAuthCallbackUrls } from '@/auth/google';

const mockAuth = {
  signInWithOAuth: jest.fn(),
  setSession: jest.fn(),
};

jest.mock('@/auth/supabase', () => ({ getSupabase: () => ({ auth: mockAuth }) }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-linking', () => ({
  createURL: jest.fn(),
  getInitialURL: jest.fn(),
  addEventListener: jest.fn(),
}));

const REDIRECT = 'fluid://auth/callback';
const PROVIDER_URL = 'https://project.supabase.co/auth/v1/authorize?provider=google';

let urlListener: ((event: { url: string }) => void) | null = null;
const remove = jest.fn();

beforeEach(() => {
  jest.resetAllMocks();
  urlListener = null;
  (Linking.createURL as jest.Mock).mockReturnValue(REDIRECT);
  (Linking.getInitialURL as jest.Mock).mockResolvedValue(null);
  (Linking.addEventListener as jest.Mock).mockImplementation((_type, listener) => {
    urlListener = listener;
    return { remove };
  });
  mockAuth.signInWithOAuth.mockResolvedValue({ data: { url: PROVIDER_URL }, error: null });
  mockAuth.setSession.mockResolvedValue({ data: { session: {} }, error: null });
});

describe('signInWithGoogle', () => {
  it('asks Supabase for the provider URL with the deep link as redirectTo and no browser redirect', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({ type: 'cancel' });

    await signInWithGoogle();

    expect(Linking.createURL).toHaveBeenCalledWith('auth/callback');
    expect(mockAuth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: REDIRECT, skipBrowserRedirect: true },
    });
    expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalledWith(PROVIDER_URL, REDIRECT);
  });

  it('sets the session from the tokens in the returned URL fragment', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: `${REDIRECT}#access_token=at-1&refresh_token=rt-1&token_type=bearer`,
    });

    await signInWithGoogle();

    expect(mockAuth.setSession).toHaveBeenCalledTimes(1);
    expect(mockAuth.setSession).toHaveBeenCalledWith({ access_token: 'at-1', refresh_token: 'rt-1' });
  });

  it.each(['cancel', 'dismiss'])('returns without error when the browser result is %s', async (type) => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({ type });

    await expect(signInWithGoogle()).resolves.toBeUndefined();
    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });

  it('throws the Supabase error from signInWithOAuth and does not open the browser', async () => {
    mockAuth.signInWithOAuth.mockResolvedValue({ data: { url: null }, error: new Error('provider off') });

    await expect(signInWithGoogle()).rejects.toThrow('provider off');
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  it('throws the error returned in the callback URL', async () => {
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: `${REDIRECT}#error=access_denied&error_code=otp_expired&error_description=Link+expired`,
    });

    await expect(signInWithGoogle()).rejects.toThrow('Link expired');
    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });

  it('throws the error from setSession', async () => {
    mockAuth.setSession.mockResolvedValue({ data: { session: null }, error: new Error('bad token') });
    (WebBrowser.openAuthSessionAsync as jest.Mock).mockResolvedValue({
      type: 'success',
      url: `${REDIRECT}#access_token=at-2&refresh_token=rt-2`,
    });

    await expect(signInWithGoogle()).rejects.toThrow('bad token');
  });
});

describe('useAuthCallbackUrls', () => {
  it('creates the session once from the URL the app was launched with', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue(`${REDIRECT}#access_token=cold-at&refresh_token=cold-rt`);

    await renderHook(() => useAuthCallbackUrls());

    await waitFor(() =>
      expect(mockAuth.setSession).toHaveBeenCalledWith({
        access_token: 'cold-at',
        refresh_token: 'cold-rt',
      }),
    );

    urlListener?.({ url: `${REDIRECT}#access_token=cold-at&refresh_token=cold-rt` });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockAuth.setSession).toHaveBeenCalledTimes(1);
  });

  it('creates the session from a url event while the app is open and removes the listener on unmount', async () => {
    const { unmount } = await renderHook(() => useAuthCallbackUrls());
    await waitFor(() => expect(urlListener).not.toBeNull());

    urlListener?.({ url: `${REDIRECT}#access_token=warm-at&refresh_token=warm-rt` });

    await waitFor(() =>
      expect(mockAuth.setSession).toHaveBeenCalledWith({
        access_token: 'warm-at',
        refresh_token: 'warm-rt',
      }),
    );
    await unmount();
    expect(remove).toHaveBeenCalled();
  });

  it('ignores URLs without tokens', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValue('fluid://learn/es');

    await renderHook(() => useAuthCallbackUrls());
    await waitFor(() => expect(Linking.getInitialURL).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });
});
