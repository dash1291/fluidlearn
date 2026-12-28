import type { DisplayItem } from '@fluid/ui/types';
import { type ReactNode, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { SILENT_TOOLS } from '@/agent/cardRegistry';
import { CardHost } from '@/cards/CardHost';
import { spacing } from '@/theme/tokens';
import { Bubble } from '@/ui/Bubble';
import { WaitingDots } from '@/ui/WaitingDots';

import { HandoffNote } from './HandoffNote';
import { SummaryNote } from './SummaryNote';
import { TutorText } from './TutorText';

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
  const shown = useMemo(() => items.filter((i) => !isSilent(i)), [items]);
  const silent = items.filter(isSilent);
  const data = useMemo(() => [...shown].reverse(), [shown]);

  return (
    <View style={styles.list}>
      {handoffAreas === null ? null : <HandoffNote areaCount={handoffAreas} />}
      {topSlot}
      <FlatList
        testID="message-list"
        style={styles.list}
        contentContainerStyle={styles.content}
        inverted
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <Item item={item} onSubmit={onSubmit} />}
        ListHeaderComponent={isWaiting(items, isStreaming) ? <WaitingDots /> : undefined}
        keyboardShouldPersistTaps="handled"
      />
      {silent.map((item) => (item.kind === 'exercise' ? <CardHost key={item.id} item={item} onSubmit={onSubmit} /> : null))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24, gap: spacing.messageGap },
});
