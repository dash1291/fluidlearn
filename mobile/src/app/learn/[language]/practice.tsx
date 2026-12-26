import { useLocalSearchParams } from 'expo-router';

import { getLanguage } from '@/config/languages';
import { LanguageNotFound } from '@/screens/learn/LanguageNotFound';
import { PracticePlaceholder } from '@/screens/learn/PracticePlaceholder';

export default function PracticeRoute() {
  const { language: code } = useLocalSearchParams<{ language: string }>();
  const language = getLanguage(code);
  return language ? <PracticePlaceholder language={language} /> : <LanguageNotFound />;
}
