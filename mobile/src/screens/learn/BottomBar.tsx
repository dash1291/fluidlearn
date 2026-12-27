import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme/tokens';
import { ModeSwitch } from '@/ui/ModeSwitch';

type Props = { language: string; active: 'learn' | 'practice' | null };

export function BottomBar({ language, active }: Props) {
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
      <ModeSwitch language={language} active={active} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.headerBottom,
    paddingHorizontal: spacing.headerSide,
  },
});
