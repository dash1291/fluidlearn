import { X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { postWordMeanings } from '@/api/memory';
import { buildVocabulary, matchesQuery } from '@/memory/vocabulary';
import type { ExtractItem, LanguageMemoryData } from '@/memory/types';
import { colors, elevation, radii, typeScale, weights } from '@/theme/tokens';

type Props = {
  open: boolean;
  onClose: () => void;
  language: string;
  languageName: string;
  memory: LanguageMemoryData | null;
  extractItems?: ExtractItem[];
  refreshMemory: () => Promise<unknown>;
  getAccessToken: () => string | null;
};

// Read-only: no strength or mastery indicator and no "Practise these" action (docs/theme.md, decision 2026-12-19).
export function VocabularyDrawer({ open, onClose, language, languageName, memory, extractItems = [], refreshMemory, getAccessToken }: Props) {
  const [query, setQuery] = useState('');
  const vocab = useMemo(() => buildVocabulary(memory, extractItems), [memory, extractItems]);

  const memoryRef = useLatest(memory);
  const refreshRef = useLatest(refreshMemory);
  const tokenRef = useLatest(getAccessToken);
  // Words scored before their meaning was recorded get one lookup per opening; the server stores the meanings.
  useEffect(() => {
    if (!open) return;
    const missing = buildVocabulary(memoryRef.current)
      .practised.filter((w) => w.needsLookup)
      .map((w) => w.word);
    if (missing.length === 0) return;
    void postWordMeanings(language, languageName, missing, () => tokenRef.current()).then((ok) => {
      if (ok) void refreshRef.current();
    });
  }, [open, language, languageName, memoryRef, refreshRef, tokenRef]);

  const total = vocab.fromPlan.length + vocab.fromCards.length;
  const plan = vocab.fromPlan.filter((p) => matchesQuery([p.native, p.romanized, p.english], query));
  const cards = vocab.fromCards.filter((w) => matchesQuery([w.word, w.pronunciation, w.translation], query));
  const practised = vocab.practised.filter((w) => matchesQuery([w.word, w.meaning], query));
  const hasItems = total + vocab.practised.length > 0;

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay} testID="vocab-overlay">
        <Pressable style={styles.scrim} accessibilityLabel="Close vocabulary" onPress={onClose} />
        <SafeAreaView style={styles.panel} testID="vocab-panel">
          <View style={styles.header}>
            <Text style={styles.title}>
              {languageName} vocabulary <Text style={styles.count}>{total} items</Text>
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.close}>
              <X size={20} strokeWidth={1.75} color={colors.textMuted} />
            </Pressable>
          </View>

          {hasItems ? (
            <TextInput
              style={styles.search}
              placeholder="Search"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Search vocabulary"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              returnKeyType="search"
            />
          ) : null}

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {!hasItems ? <Text style={styles.empty}>Nothing recorded yet. Words appear here as your tutor introduces them.</Text> : null}
            {hasItems && plan.length + cards.length + practised.length === 0 ? <Text style={styles.empty}>No matches.</Text> : null}

            {plan.length > 0 ? (
              <Section title="From your units">
                {plan.map((p) => (
                  <Row key={`${p.unitId}-${p.native}`} native={p.native} second={p.romanized} secondMuted third={p.english} />
                ))}
              </Section>
            ) : null}

            {cards.length > 0 ? (
              <Section title="Introduced in lessons">
                {cards.map((w) => (
                  <Row key={w.word} native={w.word} second={w.pronunciation ?? ''} secondMuted third={w.translation} />
                ))}
              </Section>
            ) : null}

            {practised.length > 0 ? (
              <Section title="Practised in exercises">
                {practised.map((w) => (
                  <Row
                    key={w.word}
                    native={w.word}
                    second={w.meaning ?? ''}
                    third={`${w.correct} right, ${w.incorrect} wrong`}
                    thirdMuted
                    weak={w.incorrect > w.correct}
                  />
                ))}
              </Section>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row(props: { native: string; second: string; secondMuted?: boolean; third: string; thirdMuted?: boolean; weak?: boolean }) {
  return (
    <View style={styles.row} testID={props.weak ? 'vocab-row-weak' : 'vocab-row'}>
      <Text style={[styles.cell, styles.native, props.weak && styles.weak]}>{props.native}</Text>
      <Text style={[styles.cell, props.secondMuted && styles.roman]}>{props.second}</Text>
      <Text style={[styles.cell, props.thirdMuted && styles.score]}>{props.third}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', backgroundColor: colors.overlay },
  scrim: { ...StyleSheet.absoluteFill },
  panel: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.card,
    borderBottomLeftRadius: radii.card,
    paddingHorizontal: 16,
    paddingTop: 16,
    ...elevation,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { flex: 1, fontSize: typeScale.large, fontWeight: weights.semibold, color: colors.text },
  count: { fontSize: typeScale.small, fontWeight: weights.regular, color: colors.textMuted },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  search: {
    marginBottom: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    fontSize: 16,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  body: { flex: 1 },
  bodyContent: { paddingBottom: 16 },
  empty: { color: colors.textMuted, fontSize: typeScale.small },
  section: { marginBottom: 18 },
  sectionTitle: {
    fontSize: typeScale.small,
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: colors.textMuted,
    marginBottom: 6,
  },
  row: { flexDirection: 'row', gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  cell: { flex: 1, fontSize: typeScale.body, color: colors.text },
  native: { fontWeight: weights.medium },
  roman: { color: colors.textMuted, fontStyle: 'italic' },
  score: { color: colors.textMuted, textAlign: 'right' },
  weak: { color: colors.wrong },
});
