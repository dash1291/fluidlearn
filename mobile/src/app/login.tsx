import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { getGoogleIdToken } from '@/auth/google';
import { getSupabase } from '@/auth/supabase';
import { isTestLearnerEnabled, signInWithTestLearner } from '@/auth/testLearner';
import { displayText } from '@/theme/fonts';
import { colors, radii, typeScale } from '@/theme/tokens';
import { Button } from '@/ui/Button';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  const signInWithGoogle = () =>
    run(async () => {
      const token = await getGoogleIdToken();
      if (!token) return;
      const { error: authError } = await getSupabase().auth.signInWithIdToken({
        provider: 'google',
        token,
      });
      if (authError) throw authError;
    });

  return (
    <View style={styles.container}>
      <Text style={[displayText, styles.title]}>Fluid</Text>
      <Button label="Sign in with Google" onPress={signInWithGoogle} />
      {isTestLearnerEnabled() ? (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Button
            variant="secondary"
            label="Sign in with email"
            onPress={() => run(() => signInWithTestLearner(email, password))}
          />
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontSize: typeScale.title },
  form: { alignSelf: 'stretch', gap: 12 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    paddingVertical: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.card,
  },
  error: { color: colors.wrong, fontSize: typeScale.body },
});
