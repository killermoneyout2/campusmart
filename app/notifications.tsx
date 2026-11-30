import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Empty, Header, Loading, Text } from '@/components/ui';
import { timeAgo } from '@/lib/catalog';
import { supabase } from '@/lib/supabase';
import { space, useColors } from '@/lib/theme';
import { useInbox } from '@/hooks/useInbox';
import { routeFor } from '@/hooks/usePushNotifications';
import type { AppNotification, NotificationType } from '@/types/database';

const ICON: Record<NotificationType, React.ComponentProps<typeof Ionicons>['name']> = {
  message: 'chatbubble-outline', saved: 'heart-outline', price_drop: 'trending-down-outline', review: 'star-outline',
  report_update: 'flag-outline', moderation: 'shield-outline', sold: 'checkmark-done-outline',
};

export default function Notifications() {
  const c = useColors();
  const [items, setItems] = useState<AppNotification[] | null>(null);

  useFocusEffect(useCallback(() => {
    supabase.from('notifications').select('*').neq('type', 'message').order('created_at', { ascending: false }).limit(100)
      .then(async ({ data }) => {
        setItems((data as AppNotification[]) ?? []);
        await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).neq('type', 'message');
        useInbox.getState().refreshNotifications();
      });
  }, []));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Header title="Notifications" />
      {items === null ? <Loading /> : (
        <FlatList data={items} keyExtractor={(n) => n.id}
          contentContainerStyle={{ paddingBottom: 80, width: '100%', maxWidth: 720, alignSelf: 'center' }}
          ItemSeparatorComponent={() => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 72 }} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => router.push(routeFor(item.data, item.type) as never)} accessibilityRole="button"
              style={({ pressed }) => [styles.row, !item.read_at && { backgroundColor: c.brandSoft }, pressed && { opacity: 0.8 }]}>
              <View style={[styles.icon, { backgroundColor: c.surfaceAlt }]}>
                <Ionicons name={ICON[item.type]} size={20} color={c.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={2}>{item.title}</Text>
                <Text variant="small" color="textMuted" numberOfLines={3} style={{ marginTop: 2 }}>{item.body}</Text>
                <Text variant="small" color="textFaint" style={{ marginTop: 4 }}>{timeAgo(item.created_at)}</Text>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={<Empty icon="notifications-outline" title="You're all caught up"
            body="We'll let you know when someone saves your listing, a price drops, or you get a review." />} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md, padding: space.lg },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
