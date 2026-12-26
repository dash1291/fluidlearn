import { apiUrl, authHeaders } from '@/api/client';

describe('authHeaders', () => {
  it('returns the Bearer header when there is a token', () => {
    expect(authHeaders(() => 't1')).toEqual({ Authorization: 'Bearer t1' });
  });

  it('returns no headers when there is no token', () => {
    expect(authHeaders(() => null)).toEqual({});
  });
});

describe('apiUrl', () => {
  const original = process.env.EXPO_PUBLIC_API_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = original;
  });

  it('throws a message naming EXPO_PUBLIC_API_URL when it is unset', () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(() => apiUrl()).toThrow(/EXPO_PUBLIC_API_URL/);
  });

  it('returns the value without a trailing slash', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com/';
    expect(apiUrl()).toBe('https://fluid.example.com');
  });
});
