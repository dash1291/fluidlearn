import { createContext, useContext } from 'react';

import { idlePlanActions, type PlanDesignActions } from '@/agent/usePlanDesign';

type Lesson = { languageName?: string; plan?: PlanDesignActions };

const LessonContext = createContext<Lesson>({});

export const LessonProvider = LessonContext.Provider;

export function useLanguageName(): string {
  return useContext(LessonContext).languageName ?? 'the target language';
}

export function usePlanActions(): PlanDesignActions {
  return useContext(LessonContext).plan ?? idlePlanActions;
}
