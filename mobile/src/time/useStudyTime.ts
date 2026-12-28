import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { postStudyTime } from '@/api/time';

// Counts the seconds the app is in the foreground on a Learn or Practice screen. The accumulated seconds are posted
// once when the app goes to the background, on `flush` (sign-out) and when the screen unmounts. The website posts on
// a beacon at page unload instead; a phone app is not unloaded, it is backgrounded.
export function useStudyTime(options: { language: string; initialTotalSeconds: number; getAccessToken: () => string | null }) {
  const { language, initialTotalSeconds, getAccessToken } = options;
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(initialTotalSeconds);
  const token = useRef(getAccessToken);
  const pending = useRef(0);
  const lastTick = useRef<number | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    token.current = getAccessToken;
  });

  const tick = useCallback(() => {
    if (lastTick.current === null) return;
    const delta = Math.floor((Date.now() - lastTick.current) / 1000);
    if (delta <= 0) return;
    lastTick.current += delta * 1000;
    pending.current += delta;
    setSessionSeconds((s) => s + delta);
    setTotalSeconds((s) => s + delta);
  }, []);

  const flush = useCallback(() => {
    tick();
    const seconds = pending.current;
    if (seconds <= 0) return;
    pending.current = 0;
    void postStudyTime(language, seconds, () => token.current()).then((total) => {
      if (total !== null && alive.current) setTotalSeconds((s) => Math.max(s, total));
    });
  }, [language, tick]);

  useEffect(() => {
    alive.current = true;
    if (AppState.currentState !== 'background') lastTick.current = Date.now();
    const id = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'background') {
        if (lastTick.current === null) lastTick.current = Date.now();
        return;
      }
      flush();
      lastTick.current = null;
    });
    return () => {
      clearInterval(id);
      sub.remove();
      flush();
      alive.current = false;
    };
  }, [tick, flush]);

  return { sessionSeconds, totalSeconds, flush };
}
