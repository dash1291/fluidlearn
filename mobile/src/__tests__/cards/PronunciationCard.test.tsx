import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { transcribe } from '@/api/speech';
import { LessonProvider } from '@/cards/lessonContext';
import { PronunciationCard } from '@/cards/PronunciationCard';
import { colors } from '@/theme/tokens';

jest.mock('@/api/speech', () => ({ transcribe: jest.fn() }));

const audio = jest.requireMock('expo-audio');
const player = audio.__player;
const mockTranscribe = transcribe as jest.Mock;

const input = { word: 'neeru', pronunciation: 'nee-roo', translation: 'water' };

function card(props: Partial<React.ComponentProps<typeof PronunciationCard>> = {}, extra: object = input) {
  return (
    <LessonProvider value={{ speechCode: 'kn', getAccessToken: () => 't1' }}>
      <PronunciationCard input={extra as never} submitted={false} onSubmit={jest.fn()} {...props} />
    </LessonProvider>
  );
}

async function sayIt() {
  await fireEvent.press(screen.getByText('Say it'));
  await act(async () => {});
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
});
afterEach(() => jest.useRealTimers());

describe('PronunciationCard', () => {
  it('renders fresh: label, word, pronunciation, translation, speaker and Say it', async () => {
    await render(card());
    expect(screen.getByText('Pronunciation')).toBeTruthy();
    expect(screen.getByText('neeru')).toHaveStyle({ fontSize: 18, fontWeight: '600' });
    expect(screen.getByText('nee-roo')).toHaveStyle({ fontSize: 13, fontStyle: 'italic', color: colors.textMuted });
    expect(screen.getByText('water')).toHaveStyle({ fontSize: 15, color: colors.textMuted });
    expect(screen.getByLabelText('Play pronunciation')).toBeTruthy();
    expect(screen.getByText('Say it')).toBeTruthy();
  });

  it('omits absent pronunciation and translation', async () => {
    await render(card({}, { word: 'neeru' }));
    expect(screen.queryByText('nee-roo')).toBeNull();
    expect(screen.queryByText('water')).toBeNull();
  });

  it('the speaker plays tts_text, falling back to the word', async () => {
    await render(card({}, { ...input, tts_text: 'neeru (water)' }));
    await fireEvent.press(screen.getByLabelText('Play pronunciation'));
    expect(player.replace).toHaveBeenCalledWith({
      uri: 'https://fluid.example.com/api/agent/tts?text=neeru%20(water)&lang=kn',
      headers: { Authorization: 'Bearer t1' },
    });
  });

  it('records, then transcribes, then submits { spoken }', async () => {
    mockTranscribe.mockResolvedValue({ spoken: 'neeru' });
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await sayIt();
    expect(audio.__recorder.record).toHaveBeenCalledWith({ forDuration: 3 });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(mockTranscribe).toHaveBeenCalledWith('file:///cache/recording-1.m4a', 'kn', expect.any(Function));
    expect(mockTranscribe.mock.calls[0][2]()).toBe('t1');
    expect(onSubmit).toHaveBeenCalledWith({ spoken: 'neeru' });
  });

  it('shows Listening... while recording and disables the button', async () => {
    await render(card());
    await sayIt();
    expect(screen.getByText('Listening...')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Listening...' })).toBeDisabled();
    expect(screen.getByTestId('mic-icon')).toBeTruthy();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
  });

  it('shows Transcribing... while uploading and disables the button', async () => {
    let finish!: (v: unknown) => void;
    mockTranscribe.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render(card());
    await sayIt();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByText('Transcribing...')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Transcribing...' })).toBeDisabled();
    await act(async () => finish({ spoken: 'x' }));
  });

  it.each([
    'Speech recognition is slow or down right now — try again.',
    "We couldn't hear you — try again.",
    'Something went wrong — try again.',
  ])('renders the error "%s" and re-enables the button', async (error) => {
    mockTranscribe.mockResolvedValue({ error });
    const onSubmit = jest.fn();
    await render(card({ onSubmit }));
    await sayIt();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(screen.getByText(error)).toHaveStyle({ color: colors.wrong });
    expect(screen.getByRole('button', { name: 'Say it' })).toBeEnabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a permission error and re-enables the button when the microphone is denied', async () => {
    audio.requestRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied' });
    await render(card());
    await sayIt();
    expect(screen.getByText(/microphone/i)).toHaveStyle({ color: colors.wrong });
    expect(screen.getByRole('button', { name: 'Say it' })).toBeEnabled();
    expect(mockTranscribe).not.toHaveBeenCalled();
  });

  it('submitted shows what was said in the submitted box and no Say it', async () => {
    await render(card({ submitted: true, result: { spoken: 'neeru' } }));
    expect(screen.getByText('You said: neeru')).toBeTruthy();
    expect(screen.getByTestId('pronunciation-result')).toHaveStyle({ borderColor: colors.text, borderWidth: 1.5 });
    expect(screen.queryByText('Say it')).toBeNull();
  });

  it('skipped shows a dash in the skipped box', async () => {
    await render(card({ submitted: true, result: { skipped: true } as never }));
    expect(screen.getByText('—')).toHaveStyle({ color: colors.textMuted });
    expect(screen.getByTestId('pronunciation-result')).toHaveStyle({ borderColor: colors.border });
    expect(screen.queryByText(/You said/)).toBeNull();
  });
});
