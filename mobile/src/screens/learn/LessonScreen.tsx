import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLesson } from '@/agent/useLesson';
import { usePlanDesign } from '@/agent/usePlanDesign';
import { BootstrapError, fetchLearnBootstrap } from '@/api/bootstrap';
import type { LearnBootstrap } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { LessonProvider } from '@/cards/lessonContext';
import { VerdictProvider } from '@/cards/verdicts';
import type { Language } from '@/config/languages';
import { colors, typeScale } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { WaitingDots } from '@/ui/WaitingDots';

import { Composer } from './Composer';
import { LearnHeader } from './LearnHeader';
import { MessageList } from './MessageList';

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bootstrap: LearnBootstrap };

function Lesson({ language, bootstrap }: { language: Language; bootstrap: LearnBootstrap }) {
  const { getAccessToken } = useAuth();
  const [memory, setMemory] = useState<unknown>(bootstrap.initialMemory);
  const token = useRef(getAccessToken);
  useEffect(() => {
    token.current = getAccessToken;
  }, [getAccessToken]);
  const refreshMemory = useCallback(async () => {
    try {
      const fresh = await fetchLearnBootstrap(language.code, () => token.current());
      setMemory(fresh.initialMemory);
      return fresh.initialMemory;
    } catch {
      return null;
    }
  }, [language.code]);
  const plan = usePlanDesign({
    language: language.code,
    getAccessToken: () => token.current(),
    memory,
    refreshMemory,
    initialMessages: bootstrap.initialMessages,
  });
  const { displayItems, isStreaming, sendUserMessage, submitExerciseResult } = useLesson({
    language: language.code,
    languageName: language.name,
    initialMessages: bootstrap.initialMessages,
  });

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <LessonProvider value={{ languageName: language.name, speechCode: language.speechCode, getAccessToken: () => token.current(), plan }}>
        <VerdictProvider>
          <MessageList
            items={displayItems}
            isStreaming={isStreaming}
            onSubmit={submitExerciseResult}
            handoffAreas={bootstrap.practiceHandoff?.areaCount ?? null}
          />
        </VerdictProvider>
      </LessonProvider>
      <Composer languageName={language.name} isStreaming={isStreaming} onSend={sendUserMessage} />
    </KeyboardAvoidingView>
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
    <SafeAreaView style={styles.container}>
      <LearnHeader language={language} active="learn" />
      {load.status === 'ready' ? (
        <Lesson language={language} bootstrap={load.bootstrap} />
      ) : (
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
