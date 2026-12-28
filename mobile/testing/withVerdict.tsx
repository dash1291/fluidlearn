import type { ReactNode } from 'react';

import { VerdictProvider, VerdictRecorder } from '@/cards/verdicts';

export function WithVerdict({
  cardId,
  verdict,
  children,
}: {
  cardId: string;
  verdict?: { correct: boolean; correctForm?: string };
  children: ReactNode;
}) {
  return (
    <VerdictProvider>
      {verdict ? (
        <VerdictRecorder
          input={{ ...verdict, correction: '', recorded: true, cardToolCallId: cardId }}
          submitted={false}
          toolCallId={`${cardId}-verdict`}
          onSubmit={() => {}}
        />
      ) : null}
      {children}
    </VerdictProvider>
  );
}
