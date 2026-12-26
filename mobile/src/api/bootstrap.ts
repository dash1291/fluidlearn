import { apiUrl, authHeaders } from '@/api/client';
import type { LearnBootstrap } from '@/api/types';

export class BootstrapError extends Error {
  constructor(
    readonly kind: 'unauthorized' | 'failed',
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'BootstrapError';
  }
}

export async function fetchLearnBootstrap(
  language: string,
  getAccessToken: () => string | null,
): Promise<LearnBootstrap> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl()}/api/learn/bootstrap?language=${encodeURIComponent(language)}`, {
      method: 'GET',
      headers: authHeaders(getAccessToken),
    });
  } catch (err) {
    throw new BootstrapError('failed', `Could not reach the server: ${String(err)}`);
  }
  if (response.status === 401) throw new BootstrapError('unauthorized', 'Not signed in', 401);
  if (!response.ok) throw new BootstrapError('failed', `Could not load the lesson (${response.status})`, response.status);
  return (await response.json()) as LearnBootstrap;
}
