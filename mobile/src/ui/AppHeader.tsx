import { Menu } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { HeaderMenu } from '@/screens/learn/HeaderMenu';
import { colors, spacing } from '@/theme/tokens';
import { Button } from '@/ui/Button';

type Props = {
  left?: ReactNode;
  title?: ReactNode;
  right?: ReactNode;
  totalSeconds?: number;
  onSignOut?: () => void;
};

export function AppHeader({ left, title, right, totalSeconds, onSignOut }: Props) {
  const { signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {left}
        {title}
        <View style={styles.spacer} />
        {right}
        <Button
          variant="secondary"
          accessibilityLabel="Menu"
          onPress={() => setMenuOpen(true)}
          icon={<Menu size={18} strokeWidth={1.75} color={colors.text} />}
        />
      </View>
      <HeaderMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onSignOut={onSignOut ?? signOut}
        totalSeconds={totalSeconds}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: spacing.headerTop,
    paddingHorizontal: spacing.headerSide,
    paddingBottom: spacing.headerBottom,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spacer: { flex: 1 },
});
