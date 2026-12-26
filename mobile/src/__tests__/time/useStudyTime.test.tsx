import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useStudyTime } from '@/time/useStudyTime';

const mockPost = jest.fn();
jest.mock('@/api/time', () => ({ postStudyTime: (...args: unknown[]) => mockPost(...args) }));

let change: (s: AppStateStatus) => void = () => {};
const remove = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  mockPost.mockReset();
  mockPost.mockResolvedValue(null);
  remove.mockReset();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, handler) => {
    change = handler as (s: AppStateStatus) => void;
    return { remove } as never;
  });
  (AppState as { currentState: unknown }).currentState = 'active';
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const setup = () => renderHook(() => useStudyTime({ language: 'kannada', initialTotalSeconds: 100, getAccessToken: () => 'tok' }));

describe('useStudyTime', () => {
  it('starts at zero session seconds and the bootstrap total', async () => {
    const { result } = await setup();
    expect(result.current.sessionSeconds).toBe(0);
    expect(result.current.totalSeconds).toBe(100);
  });

  it('ticks session and total while active', async () => {
    const { result } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(result.current.sessionSeconds).toBe(5);
    expect(result.current.totalSeconds).toBe(105);
  });

  it('does not tick while the app is in the background and resumes without counting the gap', async () => {
    const { result } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await act(async () => {
      change('background');
    });
    await act(async () => {
      jest.advanceTimersByTime(60000);
    });
    expect(result.current.sessionSeconds).toBe(3);
    await act(async () => {
      change('active');
      jest.advanceTimersByTime(2000);
    });
    expect(result.current.sessionSeconds).toBe(5);
  });

  it('keeps counting and posts nothing while the app is inactive', async () => {
    const { result } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(2000);
      change('inactive');
    });
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(mockPost).not.toHaveBeenCalled();
    expect(result.current.sessionSeconds).toBe(5);
  });

  it('posts the accumulated seconds once on background and takes the response total', async () => {
    mockPost.mockResolvedValue(250);
    const { result } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    await act(async () => {
      change('background');
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('kannada', 4, expect.any(Function));
    expect(mockPost.mock.calls[0][2]()).toBe('tok');
    expect(result.current.totalSeconds).toBe(250);
    await act(async () => {
      change('background');
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('does not lower the display total when the response is smaller', async () => {
    mockPost.mockResolvedValue(50);
    const { result } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(2000);
      change('background');
    });
    expect(result.current.totalSeconds).toBe(102);
  });

  it('posts the remaining seconds on unmount and nothing when there are none', async () => {
    const { unmount } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(7000);
    });
    await unmount();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('kannada', 7, expect.any(Function));
    expect(remove).toHaveBeenCalled();

    mockPost.mockClear();
    const second = await setup();
    await second.unmount();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('flush posts on demand (sign-out) and only once', async () => {
    const { result, unmount } = await setup();
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await act(async () => {
      result.current.flush();
    });
    await unmount();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});
