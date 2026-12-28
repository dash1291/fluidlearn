import { apiUrl, authHeaders } from '@/api/client';
import type { ExtractItem, LanguageMemoryData } from '@/memory/types';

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

// Runs the extraction of what lessons taught (this is what moves taught items into the practice pool) and answers
// the new items. A failure is logged and answers no items, as on the website.
export async function postExtractTaught(language: string, getAccessToken: GetToken): Promise<ExtractItem[]> {
  try {
    const res = await fetch(`${apiUrl()}/api/agent/extract-taught`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(getAccessToken) },
      body: JSON.stringify({ language }),
    });
    if (!res.ok) {
      console.warn(`extract-taught failed (${res.status})`);
      return [];
    }
    const body = (await res.json()) as { items?: unknown };
    return Array.isArray(body.items) ? (body.items as ExtractItem[]) : [];
  } catch (err) {
    console.warn('extract-taught failed', err);
    return [];
  }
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
