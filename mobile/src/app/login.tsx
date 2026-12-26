import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { getGoogleIdToken } from '@/auth/google';
import { getSupabase } from '@/auth/supabase';
import { isTestLearnerEnabled, signInWithTestLearner } from '@/auth/testLearner';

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
      <Text style={styles.title}>Fluid</Text>
      <Pressable style={styles.button} onPress={signInWithGoogle}>
        <Text style={styles.buttonText}>Sign in with Google</Text>
      </Pressable>
      {isTestLearnerEnabled() ? (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Pressable
            style={styles.button}
            onPress={() => run(() => signInWithTestLearner(email, password))}>
            <Text style={styles.buttonText}>Sign in with email</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  title: { fontSize: 32, fontWeight: '600' },
  form: { alignSelf: 'stretch', gap: 12 },
  input: { borderWidth: 1, borderColor: '#999', borderRadius: 6, padding: 10, fontSize: 16 },
  button: { backgroundColor: '#208AEF', borderRadius: 6, paddingVertical: 12, paddingHorizontal: 20 },
  buttonText: { color: '#fff', fontSize: 16, textAlign: 'center' },
  error: { color: '#c00' },
});
