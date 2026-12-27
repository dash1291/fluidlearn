import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLesson } from '@/agent/useLesson';
import { usePlanDesign } from '@/agent/usePlanDesign';
import { BootstrapError, fetchLearnBootstrap } from '@/api/bootstrap';
import { postExtractTaught } from '@/api/memory';
import type { LearnBootstrap } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { LessonProvider } from '@/cards/lessonContext';
import { VerdictProvider } from '@/cards/verdicts';
import type { Language } from '@/config/languages';
import { useLearnerMemory } from '@/memory/useLearnerMemory';
import type { ExtractItem } from '@/memory/types';
import { colors, typeScale } from '@/theme/tokens';
import { useStudyTime } from '@/time/useStudyTime';
import { Button } from '@/ui/Button';
import { WaitingDots } from '@/ui/WaitingDots';

import { VocabularyDrawer } from '../drawer/VocabularyDrawer';
import { BottomBar } from './BottomBar';
import { Composer } from './Composer';
import { asNudge, LearnNudge } from './LearnNudge';
import { LearnHeader } from './LearnHeader';
import { MessageList } from './MessageList';

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bootstrap: LearnBootstrap };

function Lesson({ language, bootstrap }: { language: Language; bootstrap: LearnBootstrap }) {
  const { getAccessToken, signOut } = useAuth();
  const [vocabularyOpen, setVocabularyOpen] = useState(false);
  const token = useRef(getAccessToken);
  useEffect(() => {
    token.current = getAccessToken;
  }, [getAccessToken]);
  const getToken = useCallback(() => token.current(), []);
  const { memory, refresh } = useLearnerMemory({ language: language.code, initial: bootstrap.initialMemory, getAccessToken: getToken });
  const time = useStudyTime({ language: language.code, initialTotalSeconds: bootstrap.initialTotalSeconds, getAccessToken: getToken });
  const plan = usePlanDesign({
    language: language.code,
    getAccessToken: getToken,
    memory,
    refreshMemory: refresh,
    initialMessages: bootstrap.initialMessages,
  });
  const { displayItems, isStreaming, sendUserMessage, submitExerciseResult } = useLesson({
    language: language.code,
    languageName: language.name,
    initialMessages: bootstrap.initialMessages,
    onTurnComplete: refresh,
  });
  const fromPractice = bootstrap.practiceHandoff !== null;
  const [extractItems, setExtractItems] = useState(bootstrap.initialExtractItems as ExtractItem[]);
  const extractRequested = useRef(false);
  useEffect(() => {
    if (extractRequested.current) return;
    extractRequested.current = true;
    void postExtractTaught(language.code, getToken).then((items) => {
      if (items.length > 0) setExtractItems((prev) => [...prev, ...items]);
    });
  }, [language.code, getToken]);

  return (
    <>
      <LearnHeader
        language={language}
        active="learn"
        sessionSeconds={time.sessionSeconds}
        totalSeconds={time.totalSeconds}
        onOpenVocabulary={() => setVocabularyOpen(true)}
        onSignOut={() => {
          time.flush();
          signOut();
        }}
      />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <LessonProvider value={{ languageName: language.name, speechCode: language.speechCode, getAccessToken: getToken, plan }}>
          <VerdictProvider>
            <MessageList
              items={displayItems}
              isStreaming={isStreaming}
              onSubmit={submitExerciseResult}
              handoffAreas={bootstrap.practiceHandoff?.areaCount ?? null}
              topSlot={<LearnNudge nudge={asNudge(bootstrap.practiceNudge)} language={language.code} fromPractice={fromPractice} />}
            />
          </VerdictProvider>
        </LessonProvider>
        <Composer languageName={language.name} isStreaming={isStreaming} onSend={sendUserMessage} />
      </KeyboardAvoidingView>
      <BottomBar language={language.code} active="learn" />
      <VocabularyDrawer
        open={vocabularyOpen}
        onClose={() => setVocabularyOpen(false)}
        language={language.code}
        languageName={language.name}
        memory={memory}
        extractItems={extractItems}
        refreshMemory={refresh}
        getAccessToken={getToken}
      />
    </>
  );
}

export function LessonScreen({ language, practiceSession }: { language: Language; practiceSession?: string }) {
  const { getAccessToken, signOut } = useAuth();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const auth = useRef({ getAccessToken, signOut });
  useEffect(() => {
    auth.current = { getAccessToken, signOut };
  }, [getAccessToken, signOut]);

  useEffect(() => {
    let active = true;
    fetchLearnBootstrap(language.code, () => auth.current.getAccessToken(), practiceSession).then(
      (bootstrap) => {
        if (active) setLoad({ status: 'ready', bootstrap });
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
  }, [language.code, practiceSession, attempt]);

  const retry = useCallback(() => {
    setLoad({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {load.status === 'ready' ? (
        <Lesson language={language} bootstrap={load.bootstrap} />
      ) : (
        <>
          <LearnHeader language={language} active="learn" />
          <View style={styles.status}>
            {load.status === 'loading' ? (
              <WaitingDots />
            ) : (
              <>
                <Text style={styles.message}>{load.message}</Text>
                <Button variant="secondary" label="Retry" onPress={retry} />
              </>
            )}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  fill: { flex: 1 },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  message: { color: colors.text, fontSize: typeScale.body, textAlign: 'center' },
});
