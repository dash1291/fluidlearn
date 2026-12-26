import type { DisplayItem } from '@fluid/ui/types';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLesson } from '@/agent/useLesson';
import type { Language } from '@/config/languages';
import { colors, radii, spacing, typeScale } from '@/theme/tokens';
import { Bubble } from '@/ui/Bubble';
import { Button } from '@/ui/Button';
import { WaitingDots } from '@/ui/WaitingDots';

import { LearnHeader } from './LearnHeader';

function Item({ item }: { item: DisplayItem }) {
  switch (item.kind) {
    case 'user_message':
      return <Bubble variant="user">{item.text}</Bubble>;
    case 'assistant_text':
      return (
        <View>
          <Bubble variant="assistant">{item.text}</Bubble>
          {item.isStreaming ? (
            <View testID="streaming-indicator">
              <WaitingDots />
            </View>
          ) : null}
        </View>
      );
    case 'error':
      return <Bubble variant="error">{item.details}</Bubble>;
    case 'summary':
      return <Text style={styles.muted}>{item.text}</Text>;
    case 'exercise':
      return <Text style={styles.muted}>{`Card: ${item.toolName} (not supported yet)`}</Text>;
  }
}

export function LessonScreen({ language }: { language: Language }) {
  const { displayItems, isStreaming, sendUserMessage } = useLesson(language);
  const [text, setText] = useState('');
  const canSend = !isStreaming && text.trim().length > 0;

  function send() {
    if (!canSend) return;
    sendUserMessage(text.trim());
    setText('');
  }

  return (
    <SafeAreaView style={styles.container}>
      <LearnHeader language={language} active="learn" />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={displayItems}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Item item={item} />}
      />
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          placeholder="Message"
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
        />
        <Button label="Send" disabled={!canSend} onPress={send} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  list: { flex: 1 },
  listContent: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 8, gap: spacing.messageGap },
  muted: { color: colors.textMuted, fontSize: typeScale.small },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  input: {
    flex: 1,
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
