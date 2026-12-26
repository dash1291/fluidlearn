import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { apiUrl, authHeaders } from '@/api/client';
import { useAccessTokenGetter } from '@/cards/lessonContext';

let modeSet = false;

export function useSpeech() {
  const getAccessToken = useAccessTokenGetter();
  const tokenRef = useRef(getAccessToken);
  useEffect(() => {
    tokenRef.current = getAccessToken;
  }, [getAccessToken]);

  const player = useAudioPlayer(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  useEffect(() => {
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish || status.error) setSpeakingKey(null);
    });
    return () => sub.remove();
  }, [player]);

  const stop = useCallback(() => {
    try {
      player.pause();
    } catch {
      // The player may already be released.
    }
    setSpeakingKey(null);
  }, [player]);

  const speak = useCallback(
    (text: string, speechCode: string, key: string) => {
      try {
        player.pause();
        if (!modeSet) {
          modeSet = true;
          setAudioModeAsync({ playsInSilentMode: true }).catch(() => {
            modeSet = false;
          });
        }
        player.replace({
          uri: `${apiUrl()}/api/agent/tts?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(speechCode)}`,
          headers: authHeaders(() => tokenRef.current()),
        });
        player.play();
        setSpeakingKey(key);
      } catch {
        setSpeakingKey(null);
      }
    },
    [player],
  );

  return { speak, speakingKey, stop };
}
