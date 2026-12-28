import { fireEvent, render, screen } from '@testing-library/react-native';

import { LessonProvider } from '@/cards/lessonContext';
import { FlashcardCard } from '@/cards/FlashcardCard';
import { displayFontFamily } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

const base = { front: 'neeru', back: 'water', pronunciation: 'nee-roo', context: 'Neeru beku.' };

function card(input: object, props: Partial<React.ComponentProps<typeof FlashcardCard>> = {}) {
  return (
    <LessonProvider value={{ languageName: 'Kannada', speechCode: 'kn', getAccessToken: () => 't1' }}>
      <FlashcardCard input={input as never} submitted={false} onSubmit={jest.fn()} {...props} />
    </LessonProvider>
  );
}

const flip = () => fireEvent.press(screen.getByTestId('flashcard-face'));

describe('FlashcardCard', () => {
  it('reading front: the front word in Fraunces and a speaker; no ratings', async () => {
    await render(card({ ...base, mode: 'reading' }));
    expect(screen.getByText('Flashcard')).toBeTruthy();
    expect(screen.getByText('neeru')).toHaveStyle({ fontFamily: displayFontFamily, fontSize: 24, fontWeight: '600' });
    expect(screen.getByLabelText('Play pronunciation')).toBeTruthy();
    expect(screen.getByTestId('flashcard-face')).toHaveStyle({ minHeight: 120, backgroundColor: colors.surface, borderRadius: 6 });
    expect(screen.queryByText('Again')).toBeNull();
  });

  it('defaults to reading when mode is missing', async () => {
    await render(card(base));
    expect(screen.getByText('neeru')).toBeTruthy();
  });

  it('listening front: speaker and the reveal prompt only', async () => {
    await render(card({ ...base, mode: 'listening' }));
    expect(screen.getByText('Tap the card to reveal.')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.getByLabelText('Play pronunciation')).toBeTruthy();
    expect(screen.queryByText('neeru')).toBeNull();
    expect(screen.queryByText('water')).toBeNull();
  });

  it('production front: back as the word and the language prompt', async () => {
    await render(card({ ...base, mode: 'production' }));
    expect(screen.getByText('water')).toHaveStyle({ fontFamily: displayFontFamily });
    expect(screen.getByText('Say it in Kannada')).toBeTruthy();
    expect(screen.queryByText('neeru')).toBeNull();
  });

  it('flipping a reading card shows the back, pronunciation and context, then the ratings row', async () => {
    await render(card({ ...base, mode: 'reading' }));
    await flip();
    expect(screen.getByText('water')).toHaveStyle({ fontFamily: displayFontFamily });
    expect(screen.queryByText('neeru')).toBeNull();
    expect(screen.getByText('nee-roo')).toHaveStyle({ fontSize: 13, fontStyle: 'italic', color: colors.textMuted });
    expect(screen.getByText('Neeru beku.')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    for (const label of ['Again', 'Hard', 'Good', 'Easy']) expect(screen.getByText(label)).toBeTruthy();
    await flip();
    expect(screen.queryByText('Again')).toBeNull();
  });

  it('flipping a listening or production card shows the front word with the back as context', async () => {
    await render(card({ front: 'neeru', back: 'water', mode: 'listening' }));
    await flip();
    expect(screen.getByText('neeru')).toHaveStyle({ fontFamily: displayFontFamily });
    expect(screen.getByText('water')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.getByLabelText('Play pronunciation')).toBeTruthy();
    expect(screen.queryByText('nee-roo')).toBeNull();
  });

  it('a rating submits { rating } and shows Rated from local state', async () => {
    const onSubmit = jest.fn();
    const { rerender } = await render(card({ ...base, mode: 'reading' }, { onSubmit }));
    await flip();
    await fireEvent.press(screen.getByText('Good'));
    expect(onSubmit).toHaveBeenCalledWith({ rating: 'good' });
    await rerender(card({ ...base, mode: 'reading' }, { onSubmit, submitted: true, result: { rating: 'good' } }));
    expect(screen.getByText('Rated: good')).toHaveStyle({ fontSize: 13, color: colors.textMuted });
    expect(screen.queryByText('Again')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });

  it('each rating sends its lowercase value', async () => {
    for (const [label, value] of [['Again', 'again'], ['Hard', 'hard'], ['Easy', 'easy']]) {
      const onSubmit = jest.fn();
      const view = await render(card({ ...base }, { onSubmit }));
      await flip();
      await fireEvent.press(screen.getByText(label));
      expect(onSubmit).toHaveBeenCalledWith({ rating: value });
      await view.unmount();
    }
  });

  it('does not flip once submitted', async () => {
    await render(card({ ...base, mode: 'reading' }, { submitted: true, result: { rating: 'easy' } }));
    await flip();
    expect(screen.getByText('neeru')).toBeTruthy();
    expect(screen.queryByText('Again')).toBeNull();
  });

  it('skipped: completed frame, no label, no ratings', async () => {
    await render(card({ ...base, mode: 'reading' }, { submitted: true, result: { skipped: true } as never }));
    expect(screen.queryByText(/Rated/)).toBeNull();
    expect(screen.queryByTestId('feedback-band')).toBeNull();
    expect(screen.getByTestId('card-frame')).toHaveStyle({ backgroundColor: colors.completed });
  });

  describe('speaker', () => {
    const player = jest.requireMock('expo-audio').__player;
    const played = (text: string) => ({
      uri: `https://fluid.example.com/api/agent/tts?text=${text}&lang=kn`,
      headers: { Authorization: 'Bearer t1' },
    });

    beforeEach(() => {
      jest.clearAllMocks();
      process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
    });

    it('plays the front text and does not flip the card', async () => {
      await render(card({ ...base, mode: 'reading' }));
      await fireEvent.press(screen.getByLabelText('Play pronunciation'));
      expect(player.replace).toHaveBeenCalledWith(played('neeru'));
      expect(screen.queryByText('Again')).toBeNull();
      expect(screen.getByText('neeru')).toBeTruthy();
    });

    it('plays tts_text when given', async () => {
      await render(card({ ...base, tts_text: 'neeru (water)', mode: 'reading' }));
      await fireEvent.press(screen.getByLabelText('Play pronunciation'));
      expect(player.replace).toHaveBeenCalledWith(played('neeru%20(water)'));
    });

    it('listening: the speaker plays without flipping, and the flipped back has one too', async () => {
      await render(card({ ...base, mode: 'listening' }));
      await fireEvent.press(screen.getByLabelText('Play pronunciation'));
      expect(player.replace).toHaveBeenCalledWith(played('neeru'));
      expect(screen.queryByText('Again')).toBeNull();
      await flip();
      expect(screen.getAllByLabelText('Play pronunciation')).toHaveLength(1);
    });

    it('reading back has no speaker', async () => {
      await render(card({ ...base, mode: 'reading' }));
      await flip();
      expect(screen.queryByLabelText('Play pronunciation')).toBeNull();
    });
  });
});
