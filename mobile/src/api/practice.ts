import { BootstrapError } from '@/api/bootstrap';
import { apiUrl, authHeaders } from '@/api/client';
import type { PracticeProgress, PracticeSession } from '@/api/types';

type Token = () => string | null;

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${apiUrl()}${path}`, init);
  } catch (err) {
    throw new BootstrapError('failed', `Could not reach the server: ${String(err)}`);
  }
}

function postJson(body: unknown, getAccessToken: Token): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(getAccessToken) },
    body: JSON.stringify(body),
  };
}

export async function startPracticeSession(language: string, getAccessToken: Token): Promise<PracticeSession> {
  const response = await send('/api/practice/session', postJson({ language }, getAccessToken));
  if (response.status === 401) throw new BootstrapError('unauthorized', 'Not signed in', 401);
  if (!response.ok) throw new BootstrapError('failed', `Could not load Practice (${response.status})`, response.status);
  return (await response.json()) as PracticeSession;
}

export async function getPracticeProgress(sessionId: string, getAccessToken: Token): Promise<PracticeProgress | null> {
  try {
    const response = await send(`/api/practice/progress?sessionId=${encodeURIComponent(sessionId)}`, {
      method: 'GET',
      headers: authHeaders(getAccessToken),
    });
    return response.ok ? ((await response.json()) as PracticeProgress) : null;
  } catch {
    return null;
  }
}

export async function abandonPractice(sessionId: string, getAccessToken: Token): Promise<'abandoned' | 'finished'> {
  const response = await send('/api/practice/abandon', postJson({ sessionId }, getAccessToken));
  if (response.status === 409) return 'finished';
  if (response.status === 401) throw new BootstrapError('unauthorized', 'Not signed in', 401);
  if (!response.ok) throw new BootstrapError('failed', `Could not start over (${response.status})`, response.status);
  return 'abandoned';
}
