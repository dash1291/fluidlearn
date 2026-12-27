import { Link } from 'expo-router';
import { RotateCcw } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { usePractice } from '@/agent/usePractice';
import { BootstrapError } from '@/api/bootstrap';
import { abandonPractice, startPracticeSession } from '@/api/practice';
import type { PracticeBootstrap } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { LessonProvider } from '@/cards/lessonContext';
import { PracticeProvider } from '@/cards/practiceContext';
import { VerdictProvider } from '@/cards/verdicts';
import type { Language } from '@/config/languages';
import { useLearnerMemory } from '@/memory/useLearnerMemory';
import { colors, spacing, typeScale } from '@/theme/tokens';
import { useStudyTime } from '@/time/useStudyTime';
import { Button } from '@/ui/Button';
import { WaitingDots } from '@/ui/WaitingDots';

import { VocabularyDrawer } from '../drawer/VocabularyDrawer';
import { BottomBar } from '../learn/BottomBar';
import { Composer } from '../learn/Composer';
import { LearnHeader } from '../learn/LearnHeader';
import { MessageList } from '../learn/MessageList';
import { ProgressBar } from './ProgressBar';

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty' }
  | { status: 'ready'; bootstrap: PracticeBootstrap };

type PracticeProps = { language: Language; bootstrap: PracticeBootstrap; onStartOver: () => Promise<void> };

function Practice({ language, bootstrap, onStartOver }: PracticeProps) {
  const { getAccessToken, signOut } = useAuth();
  const token = useRef(getAccessToken);
  useEffect(() => {
    token.current = getAccessToken;
  }, [getAccessToken]);
  const getToken = useCallback(() => token.current(), []);
  const [starting, setStarting] = useState(false);
  const [vocabularyOpen, setVocabularyOpen] = useState(false);
  const { memory, refresh } = useLearnerMemory({ language: language.code, initial: bootstrap.initialMemory, getAccessToken: getToken });
  const time = useStudyTime({ language: language.code, initialTotalSeconds: bootstrap.initialTotalSeconds, getAccessToken: getToken });
  const { displayItems, isStreaming, sendUserMessage, submitExerciseResult, progress } = usePractice({
    language: language.code,
    languageName: language.name,
    sessionId: bootstrap.sessionId,
    learnSummary: bootstrap.learnSummary,
    material: bootstrap.material,
    initialMessages: bootstrap.initialMessages,
    initialProgress: { answered: bootstrap.initialAnswered, size: bootstrap.initialSize },
    onTurnComplete: refresh,
  });

  const finished = progress.size > 0 && progress.answered >= progress.size;
  const hasSummary = displayItems.some((i) => i.kind === 'exercise' && i.toolName === 'show_practice_summary');

  async function startOver() {
    setStarting(true);
    try {
      await onStartOver();
    } finally {
      setStarting(false);
    }
  }

  return (
    <>
      <LearnHeader
        language={language}
        active="practice"
        sessionSeconds={time.sessionSeconds}
        totalSeconds={time.totalSeconds}
        onOpenVocabulary={() => setVocabularyOpen(true)}
        onSignOut={() => {
          time.flush();
          signOut();
        }}
      />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.progress}>
          <ProgressBar answered={progress.answered} size={progress.size} />
          {finished || hasSummary ? null : (
            <Button
              variant="secondary"
              label="Start over"
              disabled={starting}
              onPress={startOver}
              icon={<RotateCcw size={18} strokeWidth={1.75} color={colors.text} />}
            />
          )}
        </View>
        <LessonProvider value={{ languageName: language.name, speechCode: language.speechCode, getAccessToken: getToken }}>
          <PracticeProvider value={{ language: language.code, sessionId: bootstrap.sessionId }}>
            <VerdictProvider>
              <MessageList items={displayItems} isStreaming={isStreaming} onSubmit={submitExerciseResult} />
            </VerdictProvider>
          </PracticeProvider>
        </LessonProvider>
        <Composer languageName={language.name} isStreaming={isStreaming} onSend={sendUserMessage} />
      </KeyboardAvoidingView>
      <BottomBar language={language.code} active="practice" />
      <VocabularyDrawer
        open={vocabularyOpen}
        onClose={() => setVocabularyOpen(false)}
        language={language.code}
        languageName={language.name}
        memory={memory}
        refreshMemory={refresh}
        getAccessToken={getToken}
      />
    </>
  );
}

export function PracticeScreen({ language }: { language: Language }) {
  const { getAccessToken, signOut } = useAuth();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const auth = useRef({ getAccessToken, signOut });
  useEffect(() => {
    auth.current = { getAccessToken, signOut };
  }, [getAccessToken, signOut]);

  useEffect(() => {
    let active = true;
    startPracticeSession(language.code, () => auth.current.getAccessToken()).then(
      (session) => {
        if (!active) return;
        setLoad('empty' in session ? { status: 'empty' } : { status: 'ready', bootstrap: session });
      },
      (err) => {
        if (!active) return;
        if (err instanceof BootstrapError && err.kind === 'unauthorized') {
          auth.current.signOut();
          return;
        }
        setLoad({ status: 'error', message: err instanceof Error ? err.message : String(err) });
      },
    );
    return () => {
      active = false;
    };
  }, [language.code, attempt]);

  const rerun = useCallback(() => {
    setLoad({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const startOver = useCallback(
    async (sessionId: string) => {
      try {
        await abandonPractice(sessionId, () => auth.current.getAccessToken());
      } catch (err) {
        if (err instanceof BootstrapError && err.kind === 'unauthorized') {
          auth.current.signOut();
          return;
        }
        console.error(err);
        return;
      }
      rerun();
    },
    [rerun],
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {load.status === 'ready' ? (
        <Practice
          key={load.bootstrap.sessionId}
          language={language}
          bootstrap={load.bootstrap}
          onStartOver={() => startOver(load.bootstrap.sessionId)}
        />
      ) : (
        <>
          <LearnHeader language={language} active="practice" />
          <View style={styles.status}>
            {load.status === 'loading' ? <WaitingDots /> : null}
            {load.status === 'error' ? (
              <>
                <Text style={styles.message}>{load.message}</Text>
                <Button variant="secondary" label="Retry" onPress={rerun} />
              </>
            ) : null}
            {load.status === 'empty' ? (
              <>
                <Text style={styles.message}>Nothing to practise yet. Keep learning and come back.</Text>
                <Link href={`/learn/${language.code}`} asChild>
                  <Button label="Go to Learn" />
                </Link>
              </>
            ) : null}
          </View>
          {load.status === 'empty' ? <BottomBar language={language.code} active="practice" /> : null}
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  fill: { flex: 1 },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.headerSide,
    paddingTop: 12,
  },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  message: { color: colors.text, fontSize: typeScale.body, textAlign: 'center' },
});
