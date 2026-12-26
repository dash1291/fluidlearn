import { apiUrl, authHeaders } from '@/api/client';

type GetToken = () => string | null;

// Mirrors PlanDesignState in the website's src/lang-app/plan/designRun.ts (GET /api/plan).
export type PlanDesignState = {
  status: 'none' | 'designing' | 'roadmap' | 'failed';
  roadmap: { milestones?: { units?: { id: string }[] }[] } | null;
  units: Record<string, { status: 'designing' | 'ready' | 'failed' }>;
};

// Mirrors PlanRequestInput in the website's tools/components/planDesign.tsx.
export type PlanRequest = {
  goal: string;
  isDefault: boolean;
  level: string;
  goalOptionId?: string;
  levelOptionId?: string;
  brief: {
    timeAvailable?: string;
    register?: string;
    prioritySituations?: string[];
    exclusions?: string[];
    notes?: string;
  };
};

export async function fetchPlanState(language: string, getAccessToken: GetToken): Promise<PlanDesignState | null> {
  const res = await fetch(`${apiUrl()}/api/plan?language=${encodeURIComponent(language)}`, {
    method: 'GET',
    headers: authHeaders(getAccessToken),
  }).catch(() => null);
  if (!res?.ok) return null;
  return (await res.json()) as PlanDesignState;
}

async function post(path: string, body: unknown, getAccessToken: GetToken): Promise<boolean> {
  const res = await fetch(`${apiUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(getAccessToken) },
    body: JSON.stringify(body),
  }).catch(() => null);
  return !!res?.ok;
}

export function postRoadmap(language: string, request: PlanRequest | null, getAccessToken: GetToken): Promise<boolean> {
  return post('/api/plan/roadmap', { language, ...(request ? { request } : {}) }, getAccessToken);
}

export function postUnit(language: string, unitId: string, getAccessToken: GetToken): Promise<boolean> {
  return post('/api/plan/unit', { language, unitId }, getAccessToken);
}
