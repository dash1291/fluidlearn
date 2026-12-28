import { getSupabase } from './supabase';

export function isTestLearnerEnabled(): boolean {
  return process.env.EXPO_PUBLIC_ENABLE_TEST_LEARNER === '1';
}

export async function signInWithTestLearner(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password });
  if (error) throw error;
}
