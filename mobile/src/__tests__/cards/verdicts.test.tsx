import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { VerdictProvider, VerdictRecorder, useCardVerdict, verdictData } from '@/cards/verdicts';
import { verdictData as websiteVerdictData } from '../../../../src/lang-app/practice/verdict';

function Show({ id }: { id: string }) {
  const v = useCardVerdict(id);
  return <Text testID={`v-${id}`}>{v ? JSON.stringify(v) : 'none'}</Text>;
}

const live = { correct: false, correctForm: 'namaskara', correction: 'spelling', recorded: true, cardToolCallId: 'c1' };

describe('verdicts', () => {
  it('publishes a live recorded verdict to its card id', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder input={live} submitted={false} toolCallId="c1-verdict" onSubmit={jest.fn()} />
        <Show id="c1" />
        <Show id="c2" />
      </VerdictProvider>,
    );
    expect(JSON.parse(screen.getByTestId('v-c1').children.join(''))).toEqual({
      correct: false,
      correctForm: 'namaskara',
      correction: 'spelling',
    });
    expect(screen.getByTestId('v-c2')).toHaveTextContent('none');
  });

  it('publishes nothing when the verdict was refused', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder
          input={{ correct: true, correctForm: 'a', correction: '', recorded: false }}
          submitted={false}
          toolCallId="c1-verdict"
          onSubmit={jest.fn()}
        />
        <VerdictRecorder
          input={{ correct: true, correctForm: 'a', correction: '' }}
          result={{ recorded: false, reason: 'no_answered_card' }}
          submitted
          toolCallId="c1-verdict"
          onSubmit={jest.fn()}
        />
        <Show id="c1" />
      </VerdictProvider>,
    );
    expect(screen.getByTestId('v-c1')).toHaveTextContent('none');
  });

  it('publishes nothing when recorded is false even with a card id and a boolean correct', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder
          input={{ correct: true, correctForm: 'a', correction: '', recorded: false, cardToolCallId: 'c1' }}
          submitted={false}
          toolCallId="c1-verdict"
          onSubmit={jest.fn()}
        />
        <Show id="c1" />
      </VerdictProvider>,
    );
    expect(screen.getByTestId('v-c1')).toHaveTextContent('none');
  });

  it('publishes nothing when correct is not a boolean', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder
          input={{ correct: 'yes', recorded: true, cardToolCallId: 'c1' }}
          submitted={false}
          toolCallId="x"
          onSubmit={jest.fn()}
        />
        <Show id="c1" />
      </VerdictProvider>,
    );
    expect(screen.getByTestId('v-c1')).toHaveTextContent('none');
  });

  it('publishes after reload from saved args plus details', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder
          input={{ correct: true, correctForm: 'hello', correction: '' }}
          result={{ recorded: true, cardToolCallId: 'c9' }}
          submitted
          toolCallId="c9-verdict"
          onSubmit={jest.fn()}
        />
        <Show id="c9" />
      </VerdictProvider>,
    );
    expect(JSON.parse(screen.getByTestId('v-c9').children.join(''))).toMatchObject({ correct: true, correctForm: 'hello' });
  });

  it('renders nothing itself', async () => {
    await render(
      <VerdictProvider>
        <VerdictRecorder input={live} submitted={false} toolCallId="x" onSubmit={jest.fn()} />
      </VerdictProvider>,
    );
    expect(screen.toJSON()).toBeNull();
  });

  it('useCardVerdict returns undefined without a provider and for no id', async () => {
    await render(<Show id="c1" />);
    expect(screen.getByTestId('v-c1')).toHaveTextContent('none');
  });

  it('verdictData matches the website helper', () => {
    const cases: [unknown, unknown][] = [
      [live, undefined],
      [{ correct: true }, { recorded: true, cardToolCallId: 'a' }],
      [{ correct: true }, { skipped: true }],
      [{ correct: true }, { recorded: false, reason: 'r' }],
      [{ correct: true, recorded: true }, null],
    ];
    for (const [input, result] of cases) {
      expect(verdictData(input, result)).toEqual(websiteVerdictData(input, result));
    }
  });
});
