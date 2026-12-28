import { act, renderHook } from '@testing-library/react-native';

import { useRecorder } from '@/audio/useRecorder';

const audio = jest.requireMock('expo-audio');
const recorder = audio.__recorder;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('useRecorder', () => {
  it('uses the HIGH_QUALITY preset (m4a)', async () => {
    await renderHook(() => useRecorder());
    expect(audio.useAudioRecorder).toHaveBeenCalledWith(audio.RecordingPresets.HIGH_QUALITY);
  });

  it('permission denied gives an error and records nothing', async () => {
    audio.requestRecordingPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied' });
    const { result } = await renderHook(() => useRecorder());
    let uri: string | null = 'x';
    await act(async () => {
      uri = await result.current.record(3);
    });
    expect(uri).toBeNull();
    expect(result.current.error).toMatch(/microphone/i);
    expect(result.current.state).toBe('idle');
    expect(recorder.prepareToRecordAsync).not.toHaveBeenCalled();
    expect(recorder.record).not.toHaveBeenCalled();
  });

  it('records for the duration, stops, returns the uri and resets allowsRecording', async () => {
    const { result } = await renderHook(() => useRecorder());
    let promise!: Promise<string | null>;
    await act(async () => {
      promise = result.current.record(3);
    });
    expect(audio.setAudioModeAsync).toHaveBeenCalledWith({ allowsRecording: true, playsInSilentMode: true });
    expect(recorder.prepareToRecordAsync).toHaveBeenCalled();
    expect(recorder.record).toHaveBeenCalledWith({ forDuration: 3 });
    expect(result.current.state).toBe('recording');
    expect(recorder.stop).not.toHaveBeenCalled();

    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });
    expect(await promise).toBe('file:///cache/recording-1.m4a');
    expect(recorder.stop).toHaveBeenCalled();
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith({ allowsRecording: false, playsInSilentMode: true });
    expect(result.current.state).toBe('idle');
    expect(result.current.error).toBeNull();
  });

  it('a failure while preparing gives an error and still resets allowsRecording', async () => {
    recorder.prepareToRecordAsync.mockRejectedValueOnce(new Error('busy'));
    const { result } = await renderHook(() => useRecorder());
    let uri: string | null = 'x';
    await act(async () => {
      uri = await result.current.record(3);
    });
    expect(uri).toBeNull();
    expect(result.current.error).toBeTruthy();
    expect(audio.setAudioModeAsync).toHaveBeenLastCalledWith({ allowsRecording: false, playsInSilentMode: true });
  });
});
