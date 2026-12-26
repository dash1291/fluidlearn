import { useAgent } from '@fluid/ui/hooks';

import { apiUrl, authHeaders } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import type { Language } from '@/config/languages';

export function useLesson(language: Pick<Language, 'code' | 'name'>) {
  const { getAccessToken } = useAuth();

  return useAgent({
    endpoint: `${apiUrl()}/api/agent/message`,
    getRequestHeaders: () => authHeaders(getAccessToken),
    serverHistory: true,
    initialMessages: [],
    startTrigger: '__lesson_start__',
    getRequestParams: () => ({
      language: language.code,
      languageName: language.name,
      memoryContext: '',
      plan: null,
    }),
  });
}
