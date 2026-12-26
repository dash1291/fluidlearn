import { fireEvent, render, screen } from '@testing-library/react-native';

import { LessonProvider } from '@/cards/lessonContext';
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

  it('has a speaker per word that plays tts_text, falling back to the word', async () => {
    const audio = jest.requireMock('expo-audio').__player;
    process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
    const words = [
      { word: 'neeru', tts_text: 'neeru (water)', translation: 'water' },
      { word: 'mane', translation: 'house' },
    ];
    await render(
      <LessonProvider value={{ speechCode: 'kn', getAccessToken: () => 't1' }}>
        <VocabularyCard input={{ words }} submitted={false} onSubmit={jest.fn()} />
      </LessonProvider>,
    );
    const speakers = screen.getAllByLabelText('Play pronunciation');
    expect(speakers).toHaveLength(2);
    await fireEvent.press(speakers[0]);
    expect(audio.replace).toHaveBeenLastCalledWith({
      uri: 'https://fluid.example.com/api/agent/tts?text=neeru%20(water)&lang=kn',
      headers: { Authorization: 'Bearer t1' },
    });
    await fireEvent.press(speakers[1]);
    expect(audio.replace).toHaveBeenLastCalledWith({
      uri: 'https://fluid.example.com/api/agent/tts?text=mane&lang=kn',
      headers: { Authorization: 'Bearer t1' },
    });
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
