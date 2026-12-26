import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { cardRegistry, SILENT_TOOLS } from '@/agent/cardRegistry';
import { CardHost } from '@/cards/CardHost';
import { PracticeScoreCard } from '@/cards/PracticeScoreCard';
import { useCardVerdict, VerdictProvider } from '@/cards/verdicts';

jest.mock('expo-router', () => ({ Link: ({ children }: { children: React.ReactNode }) => children }));

function Probe({ id }: { id: string }) {
  const v = useCardVerdict(id);
  return <Text testID="probe">{v ? JSON.stringify(v) : 'none'}</Text>;
}

describe('practice registry entries', () => {
  it('maps the two practice tools and keeps the recorder silent', () => {
    expect(cardRegistry.show_practice_summary).toBe(PracticeScoreCard);
    expect(cardRegistry.record_practice_result).toBe(cardRegistry.record_answer_result);
    expect(SILENT_TOOLS.has('record_practice_result')).toBe(true);
  });

  it('publishes a verdict from record_practice_result, live args and reloaded details alike', async () => {
    const item = (input: Record<string, unknown>, result?: Record<string, unknown>) => ({
      kind: 'exercise' as const,
      id: 'e',
      toolCallId: 'v1',
      toolName: 'record_practice_result',
      input,
      submitted: result !== undefined,
      result,
    });
    const live = { recorded: true, correct: false, correctForm: 'mane', correction: 'vowel', cardToolCallId: 'c1', answered: 1, size: 5, causeLabel: 'x' };

    const { unmount } = await render(
      <VerdictProvider>
        <CardHost item={item(live)} onSubmit={jest.fn()} />
        <Probe id="c1" />
      </VerdictProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent(/"correct":false/);
    expect(screen.getByTestId('probe')).toHaveTextContent(/"correctForm":"mane"/);
    await unmount();

    await render(
      <VerdictProvider>
        <CardHost item={item({ cardToolCallId: 'c1' }, { recorded: true, correct: true })} onSubmit={jest.fn()} />
        <Probe id="c1" />
      </VerdictProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent(/"correct":true/);
  });
});
