import type { DisplayItem } from '@fluid/ui/types';
import { type ReactNode, useEffect, useRef } from 'react';
import { FlatList, type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, View } from 'react-native';

import { SILENT_TOOLS } from '@/agent/cardRegistry';
import { CardHost } from '@/cards/CardHost';
import { spacing } from '@/theme/tokens';
import { Bubble } from '@/ui/Bubble';
import { WaitingDots } from '@/ui/WaitingDots';

import { HandoffNote } from './HandoffNote';
import { SummaryNote } from './SummaryNote';
import { TutorText } from './TutorText';

const BOTTOM_THRESHOLD = 80;
const MAX_INITIAL_ITEMS = 50;

type Submit = (toolCallId: string, result: unknown) => void;

function Item({ item, onSubmit }: { item: DisplayItem; onSubmit: Submit }) {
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
      return <SummaryNote text={item.text} />;
    case 'exercise':
      return <CardHost item={item} onSubmit={onSubmit} />;
  }
}

function isWaiting(items: DisplayItem[], isStreaming: boolean) {
  if (!isStreaming) return false;
  const last = items[items.length - 1];
  return !(last?.kind === 'assistant_text' && last.text.length > 0);
}

type Props = { items: DisplayItem[]; isStreaming: boolean; onSubmit?: Submit; handoffAreas?: number | null; topSlot?: ReactNode };

const noop: Submit = () => {};

function isSilent(item: DisplayItem) {
  return item.kind === 'exercise' && SILENT_TOOLS.has(item.toolName);
}

export function MessageList({ items, isStreaming, onSubmit = noop, handoffAreas = null, topSlot = null }: Props) {
  const shown = items.filter((i) => !isSilent(i));
  const silent = items.filter(isSilent);
  const list = useRef<FlatList<DisplayItem>>(null);
  const atBottom = useRef(true);

  function followIfAtBottom() {
    if (atBottom.current) list.current?.scrollToEnd({ animated: false });
  }

  function onUserScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atBottom.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) <= BOTTOM_THRESHOLD;
  }

  useEffect(followIfAtBottom, [shown.length]);

  return (
    <View style={styles.list}>
      {handoffAreas === null ? null : <HandoffNote areaCount={handoffAreas} />}
      {topSlot}
      <FlatList
        ref={list}
        testID="message-list"
        style={styles.list}
        contentContainerStyle={styles.content}
        data={shown}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Item item={item} onSubmit={onSubmit} />}
        ListFooterComponent={isWaiting(items, isStreaming) ? <WaitingDots /> : undefined}
        initialNumToRender={Math.min(shown.length, MAX_INITIAL_ITEMS)}
        onScrollBeginDrag={onUserScroll}
        onScrollEndDrag={onUserScroll}
        onMomentumScrollEnd={onUserScroll}
        onLayout={followIfAtBottom}
        onContentSizeChange={followIfAtBottom}
        keyboardShouldPersistTaps="handled"
      />
      {silent.map((item) => (item.kind === 'exercise' ? <CardHost key={item.id} item={item} onSubmit={onSubmit} /> : null))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingTop: 24, paddingHorizontal: 16, paddingBottom: 8, gap: spacing.messageGap },
});
