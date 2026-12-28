import { apiUrl, authHeaders } from '@/api/client';

// Adds the seconds to the learner's total for the language and answers the new total, or null when the post failed.
export async function postStudyTime(language: string, seconds: number, getAccessToken: () => string | null): Promise<number | null> {
  const res = await fetch(`${apiUrl()}/api/agent/track-time`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(getAccessToken) },
    body: JSON.stringify({ language, seconds }),
  }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json().catch(() => null)) as { total_seconds?: unknown } | null;
  return typeof body?.total_seconds === 'number' ? body.total_seconds : null;
}
