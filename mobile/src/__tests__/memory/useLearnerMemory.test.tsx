import { act, renderHook } from '@testing-library/react-native';

import { useLearnerMemory } from '@/memory/useLearnerMemory';
import type { LanguageMemoryData } from '@/memory/types';

const data = (sessionCount: number): LanguageMemoryData => ({
  sessionCount,
  lastSessionDate: null,
  totalExercises: 0,
  totalCorrect: 0,
  inferredLevel: 'beginner',
  words: {},
  userPreferences: null,
  totalStudyTimeSeconds: 0,
  learningPlan: null,
});

const mockFetch = jest.fn();
beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test/';
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
});

const ok = (body: unknown) => ({ ok: true, json: async () => body });

describe('useLearnerMemory', () => {
  it('starts from the bootstrap memory without fetching', async () => {
    const { result } = await renderHook(() => useLearnerMemory({ language: 'kannada', initial: data(1), getAccessToken: () => 't' }));
    expect(result.current.memory).toEqual(data(1));
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('is null when the bootstrap has none', async () => {
    const { result } = await renderHook(() => useLearnerMemory({ language: 'kannada', initial: undefined, getAccessToken: () => null }));
    expect(result.current.memory).toBeNull();
  });

  it('refresh reads GET /api/learn/memory with the bearer token and replaces the copy', async () => {
    mockFetch.mockResolvedValue(ok(data(2)));
    const { result } = await renderHook(() => useLearnerMemory({ language: 'kannada', initial: data(1), getAccessToken: () => 'tok' }));
    let returned: unknown;
    await act(async () => {
      returned = await result.current.refresh();
    });
    expect(mockFetch).toHaveBeenCalledWith('https://api.test/api/learn/memory?language=kannada', {
      method: 'GET',
      headers: { Authorization: 'Bearer tok' },
    });
    expect(returned).toEqual(data(2));
    expect(result.current.memory).toEqual(data(2));
  });

  it('keeps the copy and answers undefined when the read fails', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 }).mockRejectedValueOnce(new Error('offline'));
    const { result } = await renderHook(() => useLearnerMemory({ language: 'kannada', initial: data(1), getAccessToken: () => 'tok' }));
    for (let i = 0; i < 2; i++) {
      let returned: unknown = 'unset';
      await act(async () => {
        returned = await result.current.refresh();
      });
      expect(returned).toBeUndefined();
    }
    expect(result.current.memory).toEqual(data(1));
  });

  it('takes a null answer as no memory', async () => {
    mockFetch.mockResolvedValue(ok(null));
    const { result } = await renderHook(() => useLearnerMemory({ language: 'kannada', initial: data(1), getAccessToken: () => 'tok' }));
    await act(async () => {
      await result.current.refresh();
    });
    expect(result.current.memory).toBeNull();
  });
});
