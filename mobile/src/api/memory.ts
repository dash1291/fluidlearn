import { apiUrl, authHeaders } from '@/api/client';
import type { LanguageMemoryData } from '@/memory/types';

type GetToken = () => string | null;

// GET /api/learn/memory answers the stored memory, or null when the learner has none. undefined means the read failed.
export async function fetchMemory(language: string, getAccessToken: GetToken): Promise<LanguageMemoryData | null | undefined> {
  const res = await fetch(`${apiUrl()}/api/learn/memory?language=${encodeURIComponent(language)}`, {
    method: 'GET',
    headers: authHeaders(getAccessToken),
  }).catch(() => null);
  if (!res?.ok) return undefined;
  return ((await res.json().catch(() => undefined)) as LanguageMemoryData | null | undefined) ?? null;
}

export const WORD_MEANINGS_LIMIT = 100;

// The server looks the words up and stores the meanings in the learner's memory.
export async function postWordMeanings(
  language: string,
  languageName: string,
  words: string[],
  getAccessToken: GetToken,
): Promise<boolean> {
  const res = await fetch(`${apiUrl()}/api/agent/word-meanings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(getAccessToken) },
    body: JSON.stringify({ languageName, words: words.slice(0, WORD_MEANINGS_LIMIT), language }),
  }).catch(() => null);
  return !!res?.ok;
}
