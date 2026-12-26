import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { fetchPlanState, type PlanDesignState, type PlanRequest, postRoadmap, postUnit } from '@/api/plan';

const POLL_MS = 5000;

export type UnitPrep = 'ready' | 'preparing' | 'failed';
export type RoadmapState = 'unknown' | 'none' | 'designing' | 'roadmap' | 'failed' | 'error';

export type PlanUnit = { id: string; title: string; detail?: unknown };
export type PlanMilestone = { id: string; title: string; description?: string; units?: PlanUnit[] };
export type StoredPlan = { goal: string; level?: string; milestones: (PlanMilestone & { units: PlanUnit[] })[] };

export type PlanDesignActions = {
  roadmapState: RoadmapState;
  isLatestPlanCard: (toolCallId?: string) => boolean;
  startRoadmap: (request: PlanRequest) => void;
  storedPlan: () => StoredPlan | null;
  unitPrep: (unitId: string) => UnitPrep;
  requestUnit: (unitId: string) => void;
  retryRoadmap: (request?: PlanRequest) => void;
  reloadPlan: () => void;
};

export const idlePlanActions: PlanDesignActions = {
  roadmapState: 'unknown',
  isLatestPlanCard: () => false,
  startRoadmap: () => {},
  storedPlan: () => null,
  unitPrep: () => 'ready',
  requestUnit: () => {},
  retryRoadmap: () => {},
  reloadPlan: () => {},
};

type Memory = { learningPlan?: { goal: string; level?: string; milestones?: PlanMilestone[] } | null } | null | undefined;

function planOf(memory: unknown) {
  return (memory as Memory)?.learningPlan ?? null;
}

// Port of the website's usePlanDesign (src/app/learn/[language]/usePlanDesign.ts). The server applies finished
// designs into the learner's memory, so this only reads the plan from memory and refetches it after each poll.
export function usePlanDesign(options: {
  language: string;
  getAccessToken: () => string | null;
  memory: unknown;
  refreshMemory: () => Promise<unknown>;
  initialMessages?: unknown[];
}): PlanDesignActions {
  const { language, getAccessToken, memory, refreshMemory, initialMessages = [] } = options;
  const [state, setState] = useState<PlanDesignState | null>(null);
  const [requests, setRequests] = useState(0);
  const [failedUnits, setFailedUnits] = useState<string[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const requested = useRef(new Set<string>());
  const autoRequested = useRef(new Set<string>());
  const roadmapStarted = useRef(false);
  const startFailed = useRef(false);
  const alive = useRef(true);
  const memoryRef = useRef(memory);
  const tokenRef = useRef(getAccessToken);
  const refreshMemoryRef = useRef(refreshMemory);
  useEffect(() => {
    memoryRef.current = memory;
    tokenRef.current = getAccessToken;
    refreshMemoryRef.current = refreshMemory;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const savedCardIds = useMemo(() => planCardIds(initialMessages), [initialMessages]);
  const token = useCallback(() => tokenRef.current(), []);

  const hasDetail = useCallback((unitId: string) => {
    const plan = planOf(memoryRef.current);
    return !!plan?.milestones?.some((m) => m.units?.some((u) => u.id === unitId && !!u.detail));
  }, []);

  const load = useCallback(async (): Promise<PlanDesignState | null> => {
    let next = await fetchPlanState(language, token);
    if (!alive.current) return null;
    if (!next) {
      setLoadFailed(true);
      return null;
    }
    setLoadFailed(false);
    if (startFailed.current) {
      if (next.status === 'none') next = { ...next, status: 'failed' };
      else startFailed.current = false;
    }
    const fresh = await refreshMemoryRef.current();
    if (!alive.current) return null;
    if (fresh !== null && fresh !== undefined) memoryRef.current = fresh;
    setState(next);
    return next;
  }, [language, token]);

  const requestUnit = useCallback(
    (unitId: string) => {
      if (requested.current.has(unitId)) return;
      requested.current.add(unitId);
      setRequests((n) => n + 1);
      setFailedUnits((ids) => ids.filter((id) => id !== unitId));
      postUnit(language, unitId, token)
        .then((ok) => {
          if (!ok && alive.current) setFailedUnits((ids) => [...ids, unitId]);
          return load();
        })
        .finally(() => {
          requested.current.delete(unitId);
          if (alive.current) setRequests((n) => n - 1);
        });
    },
    [language, token, load],
  );

  const refresh = useCallback(async () => {
    const next = await load();
    const first = next?.roadmap?.milestones?.[0]?.units?.[0]?.id;
    if (!next || next.status !== 'roadmap' || !first || hasDetail(first) || autoRequested.current.has(first)) return;
    const unit = next.units[first];
    if (!unit || unit.status === 'failed') {
      autoRequested.current.add(first);
      requestUnit(first);
    }
  }, [load, hasDetail, requestUnit]);

  const post = useCallback(
    (request: PlanRequest | null) => {
      setState((current) => ({ roadmap: null, units: {}, ...current, status: 'designing' }));
      setRequests((n) => n + 1);
      postRoadmap(language, request, token)
        .then((ok) => {
          if (ok || !request) return refresh();
          startFailed.current = true;
          if (alive.current) setState((current) => ({ roadmap: null, units: {}, ...current, status: 'failed' }));
        })
        .finally(() => {
          if (alive.current) setRequests((n) => n - 1);
        });
    },
    [language, token, refresh],
  );

  const retryRoadmap = useCallback(
    (request?: PlanRequest) => {
      if (startFailed.current && request) {
        startFailed.current = false;
        post(request);
        return;
      }
      post(null);
    },
    [post],
  );

  const startRoadmap = useCallback(
    (request: PlanRequest) => {
      if (roadmapStarted.current) return;
      roadmapStarted.current = true;
      post(request);
    },
    [post],
  );

  const isLatestPlanCard = useCallback(
    (toolCallId?: string) =>
      !toolCallId || !savedCardIds.includes(toolCallId) || savedCardIds[savedCardIds.length - 1] === toolCallId,
    [savedCardIds],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const designing =
    requests > 0 || state?.status === 'designing' || Object.values(state?.units ?? {}).some((u) => u.status === 'designing');
  useEffect(() => {
    if (!designing) return;
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [designing, refresh]);

  return {
    roadmapState: state ? state.status : loadFailed ? 'error' : 'unknown',
    isLatestPlanCard,
    startRoadmap,
    storedPlan: () => {
      const plan = planOf(memory);
      return plan
        ? {
            goal: plan.goal,
            level: plan.level,
            milestones: (plan.milestones ?? []).map((m) => ({ ...m, description: m.description ?? '', units: m.units ?? [] })),
          }
        : null;
    },
    unitPrep: (unitId: string) => {
      if (hasDetail(unitId)) return 'ready';
      return failedUnits.includes(unitId) || state?.units[unitId]?.status === 'failed' ? 'failed' : 'preparing';
    },
    requestUnit,
    retryRoadmap,
    reloadPlan: () => void refresh(),
  };
}

// Copy of planCardIds in the website's src/app/learn/[language]/PlanDesignBanner.tsx.
export function planCardIds(messages: unknown[]): string[] {
  return messages.flatMap((m) => {
    const { role, content } = (m ?? {}) as { role?: string; content?: unknown };
    if (role !== 'assistant' || !Array.isArray(content)) return [];
    return content.filter((b) => b?.type === 'toolCall' && b.name === 'set_learning_plan').map((b) => String(b.id));
  });
}
