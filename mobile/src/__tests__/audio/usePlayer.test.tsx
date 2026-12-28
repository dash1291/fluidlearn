import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useSpeech } from '@/audio/usePlayer';
import { LessonProvider } from '@/cards/lessonContext';

const audio = jest.requireMock('expo-audio');
const player = audio.__player;

function wrapper({ children }: { children: ReactNode }) {
  return <LessonProvider value={{ getAccessToken: () => 't1' }}>{children}</LessonProvider>;
}

function statusListener(): (status: object) => void {
  const calls = player.addListener.mock.calls.filter((c: unknown[]) => c[0] === 'playbackStatusUpdate');
  return calls[calls.length - 1][1];
}

beforeEach(() => {
  jest.clearAllMocks();
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com/';
});

describe('useSpeech', () => {
  it('sets the silent-mode audio mode once', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('neeru', 'kn', 'a');
      result.current.speak('neeru', 'kn', 'b');
    });
    expect(audio.setAudioModeAsync).toHaveBeenCalledTimes(1);
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith({ playsInSilentMode: true });
  });

  it('plays the tts url with the bearer header and sets speakingKey', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('nee ru&x', 'kn', 'w1');
    });
    expect(player.replace).toHaveBeenCalledWith({
      uri: 'https://fluid.example.com/api/agent/tts?text=nee%20ru%26x&lang=kn',
      headers: { Authorization: 'Bearer t1' },
    });
    expect(player.play).toHaveBeenCalled();
    expect(result.current.speakingKey).toBe('w1');
  });

  it('clears speakingKey when playback finishes', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('a', 'kn', 'w1');
    });
    await act(async () => statusListener()({ didJustFinish: true, error: null }));
    expect(result.current.speakingKey).toBeNull();
  });

  it('clears speakingKey on a playback error', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('a', 'kn', 'w1');
    });
    await act(async () => statusListener()({ didJustFinish: false, error: 'boom' }));
    expect(result.current.speakingKey).toBeNull();
  });

  it('clears speakingKey when the player throws', async () => {
    player.play.mockImplementationOnce(() => {
      throw new Error('no audio');
    });
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('a', 'kn', 'w1');
    });
    expect(result.current.speakingKey).toBeNull();
  });

  it('stop pauses and clears speakingKey', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('a', 'kn', 'w1');
    });
    await act(async () => result.current.stop());
    expect(player.pause).toHaveBeenCalled();
    expect(result.current.speakingKey).toBeNull();
  });

  it('a second speak stops the first and takes the key', async () => {
    const { result } = await renderHook(() => useSpeech(), { wrapper });
    await act(async () => {
      result.current.speak('a', 'kn', 'w1');
    });
    player.pause.mockClear();
    await act(async () => {
      result.current.speak('b', 'kn', 'w2');
    });
    expect(player.pause).toHaveBeenCalled();
    expect(player.pause.mock.invocationCallOrder[0]).toBeLessThan(player.replace.mock.invocationCallOrder[1]);
    expect(result.current.speakingKey).toBe('w2');
  });
});
