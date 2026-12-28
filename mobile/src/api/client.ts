export function apiUrl(): string {
  const value = process.env.EXPO_PUBLIC_API_URL;
  if (!value) {
    throw new Error('EXPO_PUBLIC_API_URL is not set. Set it to the Fluid server URL for this build.');
  }
  return value.replace(/\/+$/, '');
}

export function authHeaders(getAccessToken: () => string | null): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
