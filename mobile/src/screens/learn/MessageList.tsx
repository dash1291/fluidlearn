import type { DisplayItem } from '@fluid/ui/types';
import { useRef } from 'react';
import { FlatList, type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, Text } from 'react-native';

import { colors, spacing, typeScale } from '@/theme/tokens';
import { Bubble } from '@/ui/Bubble';
import { WaitingDots } from '@/ui/WaitingDots';

import { TutorText } from './TutorText';

const BOTTOM_THRESHOLD = 80;

function Item({ item }: { item: DisplayItem }) {
  switch (item.kind) {
    case 'user_message':
      return <Bubble variant="user">{item.text}</Bubble>;
    case 'assistant_text':
      return (
        <Bubble variant="assistant">
          <TutorText text={item.text} isStreaming={item.isStreaming} />
        </Bubble>
      );
    case 'error':
      return <Bubble variant="error">{item.details}</Bubble>;
    case 'summary':
      return <Text style={styles.muted}>{item.text}</Text>;
    case 'exercise':
      return <Text style={styles.muted}>{`Card: ${item.toolName} (not supported yet)`}</Text>;
  }
}

function isWaiting(items: DisplayItem[], isStreaming: boolean) {
  if (!isStreaming) return false;
  const last = items[items.length - 1];
  return !(last?.kind === 'assistant_text' && last.text.length > 0);
}

type Props = { items: DisplayItem[]; isStreaming: boolean };

export function MessageList({ items, isStreaming }: Props) {
  const list = useRef<FlatList<DisplayItem>>(null);
  const atBottom = useRef(true);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) <= BOTTOM_THRESHOLD;
  }

  return (
    <FlatList
      ref={list}
      testID="message-list"
      style={styles.list}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <Item item={item} />}
      ListFooterComponent={isWaiting(items, isStreaming) ? <WaitingDots /> : undefined}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onContentSizeChange={() => {
        if (atBottom.current) list.current?.scrollToEnd({ animated: false });
      }}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 8, gap: spacing.messageGap },
  muted: { color: colors.textMuted, fontSize: typeScale.small },
});
