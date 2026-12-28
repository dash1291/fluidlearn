import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchMemory } from '@/api/memory';

import type { LanguageMemoryData } from './types';

// Read-only copy of the learner's memory. The server is the only writer (ADR 0003); the app seeds the copy from
// the bootstrap and reads it again after a turn, a plan event or a word lookup.
export function useLearnerMemory(options: {
  language: string;
  initial: unknown;
  getAccessToken: () => string | null;
}): { memory: LanguageMemoryData | null; refresh: () => Promise<LanguageMemoryData | null | undefined> } {
  const { language, initial, getAccessToken } = options;
  const [memory, setMemory] = useState<LanguageMemoryData | null>((initial as LanguageMemoryData | null) ?? null);
  const token = useRef(getAccessToken);
  const alive = useRef(true);
  useEffect(() => {
    token.current = getAccessToken;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const fresh = await fetchMemory(language, () => token.current());
    if (fresh !== undefined && alive.current) setMemory(fresh);
    return fresh;
  }, [language]);

  return { memory, refresh };
}
