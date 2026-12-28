import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';

import { getSupabase } from './supabase';

let lastHandledUrl: string | null = null;

function callbackParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const queryStart = url.indexOf('?');
  const hashStart = url.indexOf('#');
  const parts: string[] = [];
  if (queryStart !== -1) parts.push(url.slice(queryStart + 1, hashStart > queryStart ? hashStart : undefined));
  if (hashStart !== -1) parts.push(url.slice(hashStart + 1));
  for (const part of parts) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const eq = pair.indexOf('=');
      const key = eq === -1 ? pair : pair.slice(0, eq);
      const value = eq === -1 ? '' : pair.slice(eq + 1);
      params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
    }
  }
  return params;
}

export async function createSessionFromUrl(url: string): Promise<void> {
  if (url === lastHandledUrl) return;
  const params = callbackParams(url);
  if (params.error || params.error_description) {
    lastHandledUrl = url;
    throw new Error(params.error_description ?? params.error);
  }
  const { access_token, refresh_token } = params;
  if (!access_token || !refresh_token) return;

  lastHandledUrl = url;
  const { error } = await getSupabase().auth.setSession({ access_token, refresh_token });
  if (error) throw error;
}

export async function signInWithGoogle(): Promise<void> {
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Supabase returned no Google sign-in URL.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  await createSessionFromUrl(result.url);
}

export function useAuthCallbackUrls() {
  useEffect(() => {
    const handle = (url: string | null) => {
      if (url) createSessionFromUrl(url).catch(() => {});
    };
    Linking.getInitialURL().then(handle, () => {});
    const subscription = Linking.addEventListener('url', ({ url }) => handle(url));
    return () => subscription.remove();
  }, []);
}
