import { useAgent } from '@fluid/ui/hooks';

import { formatPracticeResult } from '@/agent/resultText';
import { apiUrl, authHeaders } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';

type Props = { language: string; languageName: string; initialMessages: unknown[]; onTurnComplete?: () => void };

export function useLesson({ language, languageName, initialMessages, onTurnComplete }: Props) {
  const { getAccessToken } = useAuth();

  return useAgent({
    endpoint: `${apiUrl()}/api/agent/message`,
    getRequestHeaders: () => authHeaders(getAccessToken),
    serverHistory: true,
    initialMessages,
    startTrigger: '__lesson_start__',
    formatResult: formatPracticeResult,
    getRequestParams: () => ({ language, languageName }),
    onTurnComplete,
  });
}
