import type { ExerciseComponent } from '@fluid/ui/types';

import { ArrangeCard } from '@/cards/ArrangeCard';
import { ChoiceCard } from '@/cards/ChoiceCard';
import { FillBlankCard } from '@/cards/FillBlankCard';
import { FlashcardCard } from '@/cards/FlashcardCard';
import { LearningPlanCard } from '@/cards/LearningPlanCard';
import { LessonCard } from '@/cards/LessonCard';
import { MultipleChoiceCard } from '@/cards/MultipleChoiceCard';
import { PracticeScoreCard } from '@/cards/PracticeScoreCard';
import { PronunciationCard } from '@/cards/PronunciationCard';
import { TranslationCard } from '@/cards/TranslationCard';
import { VerdictRecorder } from '@/cards/verdicts';
import { VocabularyCard } from '@/cards/VocabularyCard';

export type CardComponent = ExerciseComponent;

export const cardRegistry: Record<string, CardComponent> = {
  show_lesson: LessonCard,
  show_vocabulary: VocabularyCard,
  record_answer_result: VerdictRecorder,
  record_practice_result: VerdictRecorder,
  show_practice_summary: PracticeScoreCard,
  show_flashcard: FlashcardCard,
  show_pronunciation_drill: PronunciationCard,
  show_multiple_choice: MultipleChoiceCard,
  show_fill_blank: FillBlankCard,
  show_translation: TranslationCard,
  show_arrange: ArrangeCard,
  ask_choice: ChoiceCard,
  set_learning_plan: LearningPlanCard,
  update_learning_plan: LearningPlanCard,
};

export const SILENT_TOOLS: ReadonlySet<string> = new Set(['record_answer_result', 'record_practice_result']);
