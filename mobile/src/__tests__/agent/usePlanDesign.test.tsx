import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { usePlanDesign } from '@/agent/usePlanDesign';
import { jsonResponse } from '../../../testing/fakeStream';

const fetchMock = jest.fn();
const refreshMemory = jest.fn();
const request = { goal: 'Talk to family', isDefault: false, level: 'beginner', brief: { notes: 'n' } };

const memoryWithPlan = (detail?: unknown) => ({
  learningPlan: {
    goal: 'Talk to family',
    level: 'beginner',
    milestones: [{ id: 'm1', title: 'Start', units: [{ id: 'u1', title: 'Hello', ...(detail ? { detail } : {}) }] }],
  },
});

function setup(state: unknown, memory: unknown = null) {
  fetchMock.mockImplementation(async (url: string, init?: { method?: string }) =>
    init?.method === 'POST' ? jsonResponse({ status: 'designing' }) : jsonResponse(typeof state === 'function' ? state() : state),
  );
  refreshMemory.mockResolvedValue(memory);
  return renderHook(() =>
    usePlanDesign({ language: 'kannada', getAccessToken: () => 't1', memory, refreshMemory, initialMessages: [] }),
  );
}

const gets = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'GET');
const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');

let appStateHandler: (state: string) => void = () => {};
const removeListener = jest.fn();

beforeEach(() => {
  removeListener.mockReset();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, fn) => {
    appStateHandler = fn as (state: string) => void;
    return { remove: removeListener } as never;
  });
  process.env.EXPO_PUBLIC_API_URL = 'https://fluid.example.com';
  fetchMock.mockReset();
  refreshMemory.mockReset();
  (globalThis as { fetch: unknown }).fetch = fetchMock;
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('usePlanDesign', () => {
  it('reads the plan state with the bearer header, then refetches memory', async () => {
    const { result } = await setup({ status: 'none', roadmap: null, units: {} });
    await waitFor(() => expect(result.current.roadmapState).toBe('none'));
    const [url, init] = gets()[0];
    expect(url).toBe('https://fluid.example.com/api/plan?language=kannada');
    expect(init.headers).toEqual({ Authorization: 'Bearer t1' });
    expect(refreshMemory).toHaveBeenCalledTimes(1);
  });

  it('refreshes when the app returns to the foreground, not when it goes to the background', async () => {
    const view = await setup({ status: 'none', roadmap: null, units: {} });
    await waitFor(() => expect(gets()).toHaveLength(1));
    await act(async () => appStateHandler('background'));
    expect(gets()).toHaveLength(1);
    await act(async () => appStateHandler('active'));
    await waitFor(() => expect(gets()).toHaveLength(2));
    expect(refreshMemory).toHaveBeenCalledTimes(2);
    await view.unmount();
    expect(removeListener).toHaveBeenCalled();
  });

  it('reports error when the plan state cannot be loaded', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}, 500));
    refreshMemory.mockResolvedValue(null);
    const { result } = await renderHook(() =>
      usePlanDesign({ language: 'kannada', getAccessToken: () => 't1', memory: null, refreshMemory }),
    );
    await waitFor(() => expect(result.current.roadmapState).toBe('error'));
    expect(refreshMemory).not.toHaveBeenCalled();
  });

  it('polls every 5 s while designing, refetching memory after each result, and stops when ready', async () => {
    jest.useFakeTimers();
    let status = 'designing';
    await setup(() => ({ status, roadmap: null, units: {} }));
    await act(async () => {});
    expect(gets()).toHaveLength(1);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(gets()).toHaveLength(2);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(gets()).toHaveLength(3);
    expect(refreshMemory).toHaveBeenCalledTimes(3);

    status = 'roadmap';
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(gets()).toHaveLength(4);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20000);
    });
    expect(gets()).toHaveLength(4);
  });

  it('posts the roadmap request with the bearer header and exactly { language, request }', async () => {
    const { result } = await setup({ status: 'none', roadmap: null, units: {} });
    await waitFor(() => expect(result.current.roadmapState).toBe('none'));
    await act(async () => result.current.startRoadmap(request));
    await waitFor(() => expect(posts()).toHaveLength(1));
    const [url, init] = posts()[0];
    expect(url).toBe('https://fluid.example.com/api/plan/roadmap');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer t1' });
    expect(JSON.parse(init.body)).toEqual({ language: 'kannada', request });
    await act(async () => result.current.startRoadmap(request));
    expect(posts()).toHaveLength(1);
  });

  it('retries a stored design with { language } only', async () => {
    const { result } = await setup({ status: 'failed', roadmap: null, units: {} });
    await waitFor(() => expect(result.current.roadmapState).toBe('failed'));
    await act(async () => result.current.retryRoadmap());
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(JSON.parse(posts()[0][1].body)).toEqual({ language: 'kannada' });
  });

  it('posts a unit request with exactly { language, unitId }', async () => {
    const { result } = await setup({ status: 'roadmap', roadmap: null, units: {} }, memoryWithPlan());
    await waitFor(() => expect(result.current.roadmapState).toBe('roadmap'));
    await act(async () => result.current.requestUnit('u1'));
    await waitFor(() => expect(posts()).toHaveLength(1));
    const [url, init] = posts()[0];
    expect(url).toBe('https://fluid.example.com/api/plan/unit');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer t1' });
    expect(JSON.parse(init.body)).toEqual({ language: 'kannada', unitId: 'u1' });
  });

  it('reads unit prep from memory detail and the polled unit status', async () => {
    const { result } = await setup({ status: 'roadmap', roadmap: null, units: { u1: { status: 'failed' } } }, memoryWithPlan());
    await waitFor(() => expect(result.current.unitPrep('u1')).toBe('failed'));
    expect(result.current.unitPrep('other')).toBe('preparing');
    const ready = await setup({ status: 'roadmap', roadmap: null, units: {} }, memoryWithPlan({ goalPhrases: [] }));
    await waitFor(() => expect(ready.result.current.roadmapState).toBe('roadmap'));
    expect(ready.result.current.unitPrep('u1')).toBe('ready');
  });

  it('draws the stored plan from memory with empty descriptions filled in', async () => {
    const { result } = await setup({ status: 'roadmap', roadmap: null, units: {} }, memoryWithPlan());
    expect(result.current.storedPlan()).toEqual({
      goal: 'Talk to family',
      level: 'beginner',
      milestones: [{ id: 'm1', title: 'Start', description: '', units: [{ id: 'u1', title: 'Hello' }] }],
    });
  });

  it('asks for the first unit once when the roadmap is ready and the unit has no detail and no row', async () => {
    const roadmap = { milestones: [{ units: [{ id: 'u1' }] }] };
    const { result } = await setup({ status: 'roadmap', roadmap, units: {} }, memoryWithPlan());
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(JSON.parse(posts()[0][1].body)).toEqual({ language: 'kannada', unitId: 'u1' });
    await act(async () => result.current.reloadPlan());
    await waitFor(() => expect(gets().length).toBeGreaterThan(2));
    expect(posts()).toHaveLength(1);
  });

  it('isLatestPlanCard follows the saved plan cards', async () => {
    const saved = [
      { role: 'assistant', content: [{ type: 'toolCall', id: 'p1', name: 'set_learning_plan' }] },
      { role: 'assistant', content: [{ type: 'toolCall', id: 'p2', name: 'set_learning_plan' }] },
    ];
    fetchMock.mockImplementation(async () => jsonResponse({ status: 'none', roadmap: null, units: {} }));
    refreshMemory.mockResolvedValue(null);
    const { result } = await renderHook(() =>
      usePlanDesign({ language: 'kannada', getAccessToken: () => 't1', memory: null, refreshMemory, initialMessages: saved }),
    );
    expect(result.current.isLatestPlanCard('p2')).toBe(true);
    expect(result.current.isLatestPlanCard('p1')).toBe(false);
    expect(result.current.isLatestPlanCard('new')).toBe(true);
    expect(result.current.isLatestPlanCard()).toBe(true);
  });
});
