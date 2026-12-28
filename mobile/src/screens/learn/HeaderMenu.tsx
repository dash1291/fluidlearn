import { LogOut } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { colors, elevation, radii, spacing, typeScale, weights } from '@/theme/tokens';
import { formatStudyTime } from '@/time/formatStudyTime';

type Props = { open: boolean; onClose: () => void; onSignOut: () => void; totalSeconds?: number };

export function HeaderMenu({ open, onClose, onSignOut, totalSeconds }: Props) {
  const email = useAuth().session?.user?.email;
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} testID="menu-backdrop" accessibilityLabel="Close menu">
        <View style={styles.card}>
          {email ? (
            <Text style={styles.account} numberOfLines={1}>
              {email}
            </Text>
          ) : null}
          {totalSeconds !== undefined ? (
            <>
              {email ? <View style={styles.divider} /> : null}
              <Text style={styles.total}>Total studied {formatStudyTime(totalSeconds)}</Text>
            </>
          ) : null}
          {email || totalSeconds !== undefined ? <View style={styles.divider} /> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onSignOut();
            }}
            style={styles.row}>
            <LogOut size={18} strokeWidth={1.75} color={colors.text} />
            <Text style={styles.rowText}>Sign out</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'flex-end', paddingTop: 64, paddingHorizontal: spacing.headerSide },
  card: {
    minWidth: 220,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    paddingHorizontal: 14,
    ...elevation,
  },
  account: { color: colors.textMuted, fontSize: typeScale.small, paddingVertical: 12 },
  total: { color: colors.textMuted, fontSize: typeScale.small, paddingVertical: 12 },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: -14 },
  row: { minHeight: spacing.minTap, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowText: { color: colors.text, fontSize: typeScale.body, fontWeight: weights.medium },
});
