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

// Mirrors PracticeBootstrap in the website's src/lang-app/practice/bootstrap.ts (POST /api/practice/session).
export type PracticeBootstrap = {
  sessionId: string;
  language: string;
  languageName: string;
  initialSize: number;
  initialMessages: unknown[];
  initialAnswered: number;
  initialMemory: unknown | null;
  learnSummary: string | null;
  material: string;
  initialTotalSeconds: number;
};

// The session route answers { empty: true, initialTotalSeconds } when the pool has no items (ticket 90).
export type PracticeSession = PracticeBootstrap | { empty: true; initialTotalSeconds: number };

export type PracticeProgress = { answered: number; size: number };
