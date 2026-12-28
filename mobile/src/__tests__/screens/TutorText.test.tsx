import { act, render, screen } from '@testing-library/react-native';

import { TutorText } from '@/screens/learn/TutorText';
import { colors } from '@/theme/tokens';
import markdownStream from '../../../testing/streams/markdown.json';

const mockParsedValues = new Set<string>();
jest.mock('react-native-marked', () => {
  const actual = jest.requireActual('react-native-marked');
  return {
    ...actual,
    useMarkdown: (value: string, options: unknown) => {
      mockParsedValues.add(value);
      return actual.useMarkdown(value, options);
    },
  };
});

const markdown = (markdownStream.chunks as string[])
  .map((c) => JSON.parse(c.slice(6)))
  .filter((e) => e.type === 'text_delta')
  .map((e) => e.delta)
  .join('');

beforeEach(() => {
  mockParsedValues.clear();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('TutorText', () => {
  it('renders bold, a list, inline code and a table from the markdown fixture', async () => {
    await render(<TutorText text={markdown} isStreaming={false} />);

    expect(screen.getByText('bold')).toHaveStyle({ fontWeight: '600' });
    expect(screen.getByText('code')).toBeTruthy();
    expect(screen.getByText('first item')).toBeTruthy();
    expect(screen.getByText('second item')).toBeTruthy();
    for (const cell of ['Word', 'Meaning', 'neeru', 'water', 'mane', 'house']) {
      expect(screen.getByText(cell)).toBeTruthy();
    }
    expect(screen.getAllByTestId('table-cell')).toHaveLength(6);
  });

  it('styles the table header on the completed background and keeps body text at 13', async () => {
    await render(<TutorText text={markdown} isStreaming={false} />);

    expect(screen.getByText('Word')).toHaveStyle({ fontWeight: '600', fontSize: 13 });
    expect(screen.getByText('neeru')).toHaveStyle({ fontSize: 13 });
    expect(screen.getAllByTestId('table-cell')[0]).toHaveStyle({ backgroundColor: colors.completed });
    expect(screen.getAllByTestId('table-cell')[2]).not.toHaveStyle({ backgroundColor: colors.completed });
  });

  it('keeps bold weight around and after inline code', async () => {
    await render(<TutorText text={'`code` then **bold** and **`both`**'} isStreaming={false} />);

    expect(screen.getByText('bold')).toHaveStyle({ fontWeight: '600' });
    expect(screen.getByText('both')).toHaveStyle({ fontWeight: '600' });
  });

  it('renders a link underlined in the text colour and a blockquote muted', async () => {
    await render(<TutorText text={'[site](https://example.com)\n\n> quoted'} isStreaming={false} />);

    expect(screen.getByText('site')).toHaveStyle({ textDecorationLine: 'underline', color: colors.text });
    expect(screen.getByText('quoted')).toHaveStyle({ color: colors.textMuted });
  });

  it('shows the cursor while streaming and not after', async () => {
    const { rerender } = await render(<TutorText text="Hello" isStreaming />);
    expect(screen.getByTestId('streaming-cursor')).toHaveStyle({ width: 2, height: 14 });

    await rerender(<TutorText text="Hello" isStreaming={false} />);
    expect(screen.queryByTestId('streaming-cursor')).toBeNull();
  });

  it('blinks the cursor on a 0.8 s step-end cycle', async () => {
    await render(<TutorText text="Hello" isStreaming />);
    expect(screen.getByTestId('streaming-cursor')).toHaveStyle({ opacity: 1 });

    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('streaming-cursor')).toHaveStyle({ opacity: 0 });

    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(screen.getByTestId('streaming-cursor')).toHaveStyle({ opacity: 1 });
  });

  it('parses a 50-delta stream at most once per 100 ms, not once per delta', async () => {
    let text = '';
    const { rerender } = await render(<TutorText text={text} isStreaming />);
    for (let i = 0; i < 50; i++) {
      text += `word${i} `;
      await rerender(<TutorText text={text} isStreaming />);
      await act(async () => {
        jest.advanceTimersByTime(10);
      });
    }
    await rerender(<TutorText text={text} isStreaming={false} />);

    expect(mockParsedValues.size).toBeLessThanOrEqual(8);
    expect(screen.getByText(text.trim())).toBeTruthy();
  });
});
