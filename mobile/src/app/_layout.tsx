import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { useAuthCallbackUrls } from '@/auth/google';
import { fontsToLoad } from '@/theme/fonts';

SplashScreen.preventAutoHideAsync();

function Routes() {
  const { session, loading } = useAuth();
  useAuthCallbackUrls();
  if (loading) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="index" />
        <Stack.Screen name="learn/[language]/index" />
        <Stack.Screen name="learn/[language]/practice" />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts(fontsToLoad);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}
