import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/tokens';

import { TabBar } from './TabBar';

type Props = { language: string; active: 'learn' | 'practice' | null; onOpenVocabulary?: () => void };

export function BottomBar({ language, active, onOpenVocabulary }: Props) {
  const insets = useSafeAreaInsets();
  const [keyboardShown, setKeyboardShown] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (keyboardShown) return null;
  return (
    <View style={[styles.bar, { paddingBottom: spacing.headerBottom + insets.bottom }]} testID="bottom-bar">
      <TabBar language={language} active={active} onOpenVocabulary={onOpenVocabulary} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.headerBottom,
    paddingHorizontal: spacing.headerSide,
  },
});
