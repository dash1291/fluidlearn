import type { ExtractItem, LanguageMemoryData, Phrase, VocabularyEntry } from './types';

// Copy of normaliseKey in the website's src/lang-app/memory/normaliseKey.ts; a test compares them.
export function normaliseKey(text: string): string {
  return text.trim().toLowerCase();
}

export type Practised = { word: string; meaning: string | null; needsLookup: boolean; correct: number; incorrect: number };

export type Vocabulary = {
  fromPlan: (Phrase & { unitId: string })[];
  fromCards: VocabularyEntry[];
  practised: Practised[];
};

// Copy of buildVocabulary in the website's src/lang-app/memory/store.ts; a test compares them.
export function buildVocabulary(data: LanguageMemoryData | null | undefined, extractItems: ExtractItem[] = []): Vocabulary {
  const fromPlan: (Phrase & { unitId: string })[] = [];
  for (const m of data?.learningPlan?.milestones ?? []) {
    for (const u of m.units ?? []) {
      if (u.status === 'pending' || !u.detail) continue;
      for (const p of [...u.detail.goalPhrases, ...u.detail.vocabulary]) fromPlan.push({ ...p, unitId: u.id });
    }
  }
  const stored = Object.values(data?.vocabulary ?? {}).sort((a, b) => a.firstSeen - b.firstSeen);

  const meanings = new Map<string, string>();
  for (const p of fromPlan) {
    meanings.set(normaliseKey(p.native), p.english);
    meanings.set(normaliseKey(p.romanized), p.english);
  }
  for (const c of stored) meanings.set(normaliseKey(c.word), c.translation);

  const practised = Object.entries(data?.words ?? {})
    .map(([word, w]) => ({
      word,
      meaning: w.meaning ?? meanings.get(normaliseKey(word)) ?? null,
      needsLookup: !w.meaning || !w.meaningSource,
      correct: w.correctCount,
      incorrect: w.incorrectCount,
    }))
    .sort((a, b) => b.incorrect - a.incorrect || b.correct - a.correct);

  const seen = new Set<string>();
  for (const p of fromPlan) seen.add(normaliseKey(p.native)).add(normaliseKey(p.romanized));
  for (const c of stored) {
    seen.add(normaliseKey(c.word));
    if (c.pronunciation) seen.add(normaliseKey(c.pronunciation));
  }
  for (const w of practised) seen.add(normaliseKey(w.word));

  const fromCards = [...stored];
  for (const item of extractItems) {
    const keys = [item.text, item.romanized].filter((k): k is string => !!k && !!normaliseKey(k)).map(normaliseKey);
    if (keys.length === 0 || keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    fromCards.push({
      word: item.text,
      translation: item.meaning,
      ...(item.romanized ? { pronunciation: item.romanized } : {}),
      firstSeen: 0,
    });
  }
  return { fromPlan, fromCards, practised };
}

type Field = string | null | undefined;

// Copy of matchesQuery in the website's src/app/learn/[language]/matchesQuery.ts; a test compares them.
export function matchesQuery(fields: Field[], query: string): boolean {
  const q = query.trim().normalize('NFC').toLowerCase();
  if (!q) return true;
  return fields.some((f) => f != null && f.normalize('NFC').toLowerCase().includes(q));
}
