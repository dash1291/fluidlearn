import { useAgent } from '@fluid/ui/hooks';

import { apiUrl, authHeaders } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';

import { LESSON_LANGUAGE } from './lesson';

export function useLesson() {
  const { getAccessToken } = useAuth();

  return useAgent({
    endpoint: `${apiUrl()}/api/agent/message`,
    getRequestHeaders: () => authHeaders(getAccessToken),
    serverHistory: true,
    initialMessages: [],
    startTrigger: '__lesson_start__',
    getRequestParams: () => ({
      language: LESSON_LANGUAGE.code,
      languageName: LESSON_LANGUAGE.name,
      memoryContext: '',
      plan: null,
    }),
  });
}
