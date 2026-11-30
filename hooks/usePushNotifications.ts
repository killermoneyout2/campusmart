import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true,
    }),
  });
}

// Where a tapped notification should open.
export function routeFor(data: Record<string, unknown> | undefined, type?: string) {
  if (!data) return '/notifications';
  if ((type ?? data.type) === 'sold' && data.listing_id) return `/review/${data.listing_id}`;
  if (data.conversation_id) return `/chat/${data.conversation_id}`;
  if (data.listing_id) return `/listing/${data.listing_id}`;
  if (data.profile_id) return `/member/${data.profile_id}`;
  return '/notifications';
}

/** Registers this phone for push, saves its Expo token, and opens the right screen on tap. */
export function usePushNotifications(userId: string | undefined) {
  useEffect(() => {
    if (!userId || Platform.OS === 'web') return;
    let cancelled = false;
    (async () => {
      try {
        if (!Device.isDevice) return;
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Messages and updates', importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 120, 200], lightColor: '#D4A017',
          });
        }
        let { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted' || cancelled) return;
        const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
        if (!projectId || String(projectId).startsWith('REPLACE')) return; // not set up for push yet
        const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
        (globalThis as { __pushToken?: string }).__pushToken = token;
        await supabase.from('push_tokens').upsert(
          { token, user_id: userId, platform: Platform.OS, updated_at: new Date().toISOString() },
          { onConflict: 'token' });
      } catch {
        // Push is a bonus; never block the app on it.
      }
    })();

    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      router.push(routeFor(r.notification.request.content.data as Record<string, unknown>) as never);
    });
    return () => { cancelled = true; sub.remove(); };
  }, [userId]);
}
