import type { ExerciseComponentProps } from '@fluid/ui/types';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Verdict = { correct: boolean; correctForm?: string; correction?: string };

type VerdictData = {
  recorded?: boolean;
  correct?: boolean;
  correctForm?: string;
  correction?: string;
  cardToolCallId?: string;
};

type Ctx = { verdicts: Record<string, Verdict>; publish: (cardToolCallId: string, verdict: Verdict) => void };

const VerdictContext = createContext<Ctx>({ verdicts: {}, publish: () => {} });

// Copy of the website's verdictData (src/lang-app/practice/verdict.ts); a test compares them.
export function verdictData(input: unknown, result: unknown): VerdictData {
  const details = result && typeof result === 'object' && 'recorded' in result ? (result as VerdictData) : {};
  return { ...(input as VerdictData), ...details };
}

export function VerdictProvider({ children }: { children: ReactNode }) {
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const publish = useCallback((id: string, verdict: Verdict) => {
    setVerdicts((prev) => {
      const old = prev[id];
      if (
        old &&
        old.correct === verdict.correct &&
        old.correctForm === verdict.correctForm &&
        old.correction === verdict.correction
      ) {
        return prev;
      }
      return { ...prev, [id]: verdict };
    });
  }, []);
  const value = useMemo(() => ({ verdicts, publish }), [verdicts, publish]);
  return <VerdictContext.Provider value={value}>{children}</VerdictContext.Provider>;
}

export function useCardVerdict(toolCallId?: string): Verdict | undefined {
  const { verdicts } = useContext(VerdictContext);
  return toolCallId ? verdicts[toolCallId] : undefined;
}

export function VerdictRecorder({ input, result }: ExerciseComponentProps) {
  const { publish } = useContext(VerdictContext);
  const data = verdictData(input, result);
  const { recorded, correct, correctForm, correction, cardToolCallId } = data;

  useEffect(() => {
    if (recorded !== true || typeof correct !== 'boolean' || !cardToolCallId) return;
    publish(cardToolCallId, { correct, correctForm, correction });
  }, [publish, recorded, correct, correctForm, correction, cardToolCallId]);

  return null;
}
