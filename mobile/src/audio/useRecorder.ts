import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { useCallback, useState } from 'react';

export type RecorderState = 'idle' | 'recording';

const DENIED = 'Microphone access is off. Allow it in Settings to use pronunciation practice.';
const FAILED = "We couldn't start the microphone — try again.";

export function useRecorder() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [state, setState] = useState<RecorderState>('idle');
  const [error, setError] = useState<string | null>(null);

  const record = useCallback(
    async (seconds: number): Promise<string | null> => {
      setError(null);
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) {
          setError(DENIED);
          return null;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record({ forDuration: seconds });
        setState('recording');
        await new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000));
        await recorder.stop();
        return recorder.uri;
      } catch {
        setError(FAILED);
        return null;
      } finally {
        setState('idle');
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
      }
    },
    [recorder],
  );

  return { record, state, error };
}
