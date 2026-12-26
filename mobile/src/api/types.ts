// Mirrors LearnBootstrap in the website's src/lang-app/learn/bootstrap.ts (GET /api/learn/bootstrap).
export type LearnBootstrap = {
  language: string;
  languageName: string;
  initialMessages: unknown[];
  initialMemory: unknown | null;
  initialExtractItems: unknown[];
  practiceHandoff: { sessionId: string; areaCount: number } | null;
  practiceNudge: unknown;
  initialTotalSeconds: number;
};
