import { fireEvent, render, screen } from '@testing-library/react-native';

import { VocabularyCard } from '@/cards/VocabularyCard';
import { colors, radii } from '@/theme/tokens';

const input = {
  words: [
    { word: 'neeru', translation: 'water', pronunciation: 'nee-roo', example: 'neeru beku' },
    { word: 'mane', translation: 'house' },
  ],
};

describe('VocabularyCard', () => {
  it('renders every field of each word', async () => {
    await render(<VocabularyCard input={input} submitted={false} onSubmit={jest.fn()} />);

    expect(screen.getByText('Vocabulary')).toBeTruthy();
    expect(screen.getByText('neeru')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
    expect(screen.getByText('nee-roo')).toHaveStyle({ fontSize: 13, fontStyle: 'italic', color: colors.textMuted });
    expect(screen.getByText('water')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.getByText('neeru beku')).toHaveStyle({ fontSize: 13, color: colors.textMuted });
    expect(screen.getAllByTestId('vocab-item')[0]).toHaveStyle({ backgroundColor: colors.surface, borderRadius: radii.control });
  });

  it('does not render absent optional fields', async () => {
    await render(<VocabularyCard input={{ words: [input.words[1]] }} submitted={false} onSubmit={jest.fn()} />);
    expect(screen.getByText('mane')).toBeTruthy();
    expect(screen.getByText('house')).toBeTruthy();
    expect(screen.queryByTestId('vocab-pronunciation')).toBeNull();
    expect(screen.queryByTestId('vocab-example')).toBeNull();
  });

  it('keeps a 40 by 40 space per word for the speaker button, with no icon', async () => {
    await render(<VocabularyCard input={input} submitted={false} onSubmit={jest.fn()} />);
    const slots = screen.getAllByTestId('vocab-speaker-slot');
    expect(slots).toHaveLength(2);
    expect(slots[0]).toHaveStyle({ width: 40, height: 40 });
    expect(screen.queryByRole('button', { name: /speak|play/i })).toBeNull();
  });

  it('submits {acknowledged:true} from Got it, then shows Reviewed', async () => {
    const onSubmit = jest.fn();
    const { rerender } = await render(<VocabularyCard input={input} submitted={false} onSubmit={onSubmit} />);
    await fireEvent.press(screen.getByText('Got it'));
    expect(onSubmit).toHaveBeenCalledWith({ acknowledged: true });

    await rerender(<VocabularyCard input={input} submitted result={{ acknowledged: true }} onSubmit={onSubmit} />);
    expect(screen.getByText('Reviewed')).toBeTruthy();
    expect(screen.queryByText('Got it')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });
});
