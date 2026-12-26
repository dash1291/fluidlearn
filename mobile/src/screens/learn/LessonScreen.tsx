import type { DisplayItem } from '@fluid/ui/types';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLesson } from '@/agent/useLesson';
import { useAuth } from '@/auth/AuthProvider';

function Item({ item }: { item: DisplayItem }) {
  switch (item.kind) {
    case 'user_message':
      return <Text style={[styles.bubble, styles.user]}>{item.text}</Text>;
    case 'assistant_text':
      return (
        <View style={styles.assistant}>
          <Text style={styles.bubble}>{item.text}</Text>
          {item.isStreaming ? (
            <Text testID="streaming-indicator" style={styles.muted}>
              ...
            </Text>
          ) : null}
        </View>
      );
    case 'error':
      return <Text style={styles.error}>{item.details}</Text>;
    case 'summary':
      return <Text style={styles.muted}>{item.text}</Text>;
    case 'exercise':
      return <Text style={styles.muted}>{`Card: ${item.toolName} (not supported yet)`}</Text>;
  }
}

export function LessonScreen() {
  const { displayItems, isStreaming, sendUserMessage } = useLesson();
  const { signOut } = useAuth();
  const [text, setText] = useState('');
  const canSend = !isStreaming && text.trim().length > 0;

  function send() {
    if (!canSend) return;
    sendUserMessage(text.trim());
    setText('');
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={signOut}>
          <Text style={styles.link}>Sign out</Text>
        </Pressable>
      </View>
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
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
        />
        <Pressable
          style={[styles.send, !canSend && styles.sendDisabled]}
          disabled={!canSend}
          onPress={send}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12 },
  link: { color: '#208AEF', fontSize: 16 },
  list: { flex: 1 },
  listContent: { padding: 12, gap: 10 },
  assistant: { alignSelf: 'flex-start', maxWidth: '85%' },
  bubble: { fontSize: 16 },
  user: { alignSelf: 'flex-end', textAlign: 'right', maxWidth: '85%' },
  muted: { color: '#777', fontSize: 14 },
  error: { color: '#c00', fontSize: 15 },
  composer: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#999', borderRadius: 6, padding: 10, fontSize: 16 },
  send: { backgroundColor: '#208AEF', borderRadius: 6, paddingVertical: 12, paddingHorizontal: 16 },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: '#fff', fontSize: 16 },
});
