import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useAuth } from '@/stores/auth';
import { useColors, useScheme } from '@/lib/theme';
import { isConfigured } from '@/lib/supabase';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useInboxSync } from '@/hooks/useInbox';
import { useSavedSync } from '@/hooks/useSaved';
import { OfflineBanner } from '@/components/OfflineBanner';
import { NotConfigured } from '@/components/NotConfigured';
import { BannedNotice } from '@/components/BannedNotice';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Syne_700Bold, Syne_800ExtraBold, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
  });
  const ready = useAuth((s) => s.ready);
  const init = useAuth((s) => s.init);
  const c = useColors();
  const scheme = useScheme();

  useEffect(() => init(), [init]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(c.bg).catch(() => {}); }, [c.bg]);
  useEffect(() => { if (fontsLoaded && ready) SplashScreen.hideAsync().catch(() => {}); }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <SafeAreaProvider>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {isConfigured ? <AuthedApp /> : <NotConfigured />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AuthedApp() {
  const session = useAuth((s) => s.session);
  const profile = useAuth((s) => s.profile);
  const segments = useSegments();
  const c = useColors();

  usePushNotifications(session?.user.id);
  useInboxSync(session?.user.id);
  useSavedSync(session?.user.id ?? null);

  // Keep signed-out visitors in the sign-in flow and signed-in members out of it.
  useEffect(() => {
    const inAuth = segments[0] === '(auth)';
    const isPublic = ['rules', 'privacy', 'safety'].includes(segments[0] ?? '');
    if (!session && !inAuth && !isPublic) router.replace('/(auth)/welcome');
    else if (session && inAuth && (segments as string[])[1] !== 'reset') router.replace('/');
  }, [session, segments]);

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg },
        animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="sell" options={{ presentation: 'modal' }} />
        <Stack.Screen name="listing/[id]/edit" options={{ presentation: 'modal' }} />
        <Stack.Screen name="report" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review/[listing]" options={{ presentation: 'modal' }} />
      </Stack>
      {profile?.is_banned && session ? <BannedNotice reason={profile.banned_reason} /> : null}
      <OfflineBanner />
    </View>
  );
}
