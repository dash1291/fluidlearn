import { useLocalSearchParams } from 'expo-router';

import { getLanguage } from '@/config/languages';
import { LanguageNotFound } from '@/screens/learn/LanguageNotFound';
import { LessonScreen } from '@/screens/learn/LessonScreen';

export default function LearnRoute() {
  const { language: code } = useLocalSearchParams<{ language: string }>();
  const language = getLanguage(code);
  return language ? <LessonScreen language={language} /> : <LanguageNotFound />;
}
