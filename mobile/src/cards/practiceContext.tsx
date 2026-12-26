import { createContext, useContext } from 'react';

type PracticeSession = { language?: string; sessionId?: string };

const PracticeContext = createContext<PracticeSession>({});

export const PracticeProvider = PracticeContext.Provider;

export function usePracticeSession(): PracticeSession {
  return useContext(PracticeContext);
}
