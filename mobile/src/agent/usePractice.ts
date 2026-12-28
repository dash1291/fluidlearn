import { useAgent } from '@fluid/ui/hooks';
import type { DisplayItem } from '@fluid/ui/types';
import { useCallback, useEffect, useRef, useState } from 'react';

import { formatPracticeResult } from '@/agent/resultText';
import { getPracticeProgress } from '@/api/practice';
import type { PracticeProgress } from '@/api/types';
import { apiUrl, authHeaders } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';

export const PRACTICE_RECORD_TOOL = 'record_practice_result';

type Props = {
  language: string;
  languageName: string;
  sessionId: string;
  learnSummary: string | null;
  material: string;
  initialMessages: unknown[];
  initialProgress: PracticeProgress;
  onTurnComplete?: () => void;
};

export function usePractice({
  language,
  languageName,
  sessionId,
  learnSummary,
  material,
  initialMessages,
  initialProgress,
  onTurnComplete,
}: Props) {
  const { getAccessToken } = useAuth();
  const [progress, setProgress] = useState<PracticeProgress>(initialProgress);
  const token = useRef(getAccessToken);
  useEffect(() => {
    token.current = getAccessToken;
  }, [getAccessToken]);

  const refreshProgress = useCallback(() => {
    getPracticeProgress(sessionId, () => token.current()).then((next) => {
      if (next) setProgress((cur) => (next.answered >= cur.answered && next.size >= cur.size ? next : cur));
    });
  }, [sessionId]);

  const agent = useAgent({
    endpoint: `${apiUrl()}/api/practice/message`,
    getRequestHeaders: () => authHeaders(getAccessToken),
    serverHistory: true,
    initialMessages,
    startTrigger: '__practice_start__',
    formatResult: formatPracticeResult,
    getRequestParams: () => ({ language, languageName, sessionId, learnSummary, material }),
    onToolCall: refreshProgress,
    holdReplyUntil: (item: DisplayItem) => item.kind === 'exercise' && item.toolName === PRACTICE_RECORD_TOOL,
    onTurnComplete: () => {
      refreshProgress();
      onTurnComplete?.();
    },
  });

  return { ...agent, progress };
}
