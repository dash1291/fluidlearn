jest.mock('expo-sqlite/localStorage/install', () => ({}));

jest.mock('expo-audio', () => {
  const player = {
    replace: jest.fn(),
    play: jest.fn(),
    pause: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  };
  const recorder = {
    prepareToRecordAsync: jest.fn(async () => {}),
    record: jest.fn(),
    stop: jest.fn(async () => {}),
    uri: 'file:///cache/recording-1.m4a',
  };
  return {
    __player: player,
    __recorder: recorder,
    useAudioPlayer: jest.fn(() => player),
    useAudioRecorder: jest.fn(() => recorder),
    setAudioModeAsync: jest.fn(async () => {}),
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
    RecordingPresets: { HIGH_QUALITY: { extension: '.m4a' }, LOW_QUALITY: { extension: '.m4a' } },
  };
});

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
