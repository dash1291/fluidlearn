import { useLocalSearchParams } from 'expo-router';

import { getLanguage } from '@/config/languages';
import { LanguageNotFound } from '@/screens/learn/LanguageNotFound';
import { PracticeScreen } from '@/screens/practice/PracticeScreen';

export default function PracticeRoute() {
  const { language: code, again } = useLocalSearchParams<{ language: string; again?: string }>();
  const language = getLanguage(code);
  return language ? <PracticeScreen key={again ?? 'first'} language={language} /> : <LanguageNotFound />;
}
