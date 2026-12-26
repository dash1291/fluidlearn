import { useLocalSearchParams } from 'expo-router';

import { getLanguage } from '@/config/languages';
import { LanguageNotFound } from '@/screens/learn/LanguageNotFound';
import { LessonScreen } from '@/screens/learn/LessonScreen';

export default function LearnRoute() {
  const { language: code, practiceSession } = useLocalSearchParams<{ language: string; practiceSession?: string }>();
  const language = getLanguage(code);
  return language ? <LessonScreen key={practiceSession ?? 'none'} language={language} practiceSession={practiceSession} /> : <LanguageNotFound />;
}
