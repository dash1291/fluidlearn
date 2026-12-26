import { ArrowUp } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, radii } from '@/theme/tokens';
import { Button } from '@/ui/Button';

type Props = { languageName: string; isStreaming: boolean; onSend: (text: string) => void };

export function Composer({ languageName, isStreaming, onSend }: Props) {
  const [text, setText] = useState('');
  const canSend = !isStreaming && text.trim().length > 0;

  function send() {
    if (!canSend) return;
    onSend(text.trim());
    setText('');
  }

  return (
    <View style={styles.composer}>
      <TextInput
        style={styles.input}
        multiline
        placeholder={`Message your ${languageName} tutor...`}
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
      />
      <Button
        accessibilityLabel="Send"
        disabled={!canSend}
        onPress={send}
        icon={<ArrowUp size={18} strokeWidth={1.75} color={colors.onAccent} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
  },
});
